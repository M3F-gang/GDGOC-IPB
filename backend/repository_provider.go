package main

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"net/url"
	"regexp"
	"sort"
	"strings"
	"sync"
	"time"
	"unicode/utf8"
)

var commitHash = regexp.MustCompile(`^[a-fA-F0-9]{40,64}$`)

type publicRepository struct {
	Host   string
	Path   string
	Branch string
	Commit string
}

type repositoryClient struct{ http *http.Client }

func newRepositoryClient() repositoryClient {
	return repositoryClient{http: &http.Client{Timeout: 10 * time.Second, CheckRedirect: func(*http.Request, []*http.Request) error { return http.ErrUseLastResponse }}}
}

func (c repositoryClient) get(ctx context.Context, endpoint string, out any) error {
	_, err := c.getWithHeader(ctx, endpoint, out)
	return err
}

func (c repositoryClient) getWithHeader(ctx context.Context, endpoint string, out any) (http.Header, error) {
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, endpoint, nil)
	if err != nil {
		return nil, err
	}
	req.Header.Set("Accept", "application/json")
	req.Header.Set("User-Agent", "TrustBridge")
	res, err := c.http.Do(req)
	if err != nil {
		return nil, errors.New("repository tidak dapat dihubungi")
	}
	defer res.Body.Close()
	if res.StatusCode != http.StatusOK {
		return nil, fmt.Errorf("repository tidak dapat diakses secara publik (HTTP %d)", res.StatusCode)
	}
	limited := io.LimitReader(res.Body, 2*1024*1024+1)
	body, err := io.ReadAll(limited)
	if err != nil || len(body) > 2*1024*1024 {
		return nil, errors.New("respons repository terlalu besar")
	}
	if err = json.Unmarshal(body, out); err != nil {
		return nil, errors.New("respons repository tidak valid")
	}
	return res.Header, nil
}

func (c repositoryClient) inspect(ctx context.Context, addr repositoryAddress) (publicRepository, error) {
	r := publicRepository{Host: addr.Host, Path: addr.Path}
	switch addr.Host {
	case "github.com":
		var meta struct {
			Private       *bool  `json:"private"`
			DefaultBranch string `json:"default_branch"`
		}
		base := "https://api.github.com/repos/" + addr.Path
		if err := c.get(ctx, base, &meta); err != nil {
			return r, err
		}
		if meta.Private == nil || *meta.Private || meta.DefaultBranch == "" {
			return r, errors.New("repository harus publik dan memiliki branch")
		}
		var commit struct {
			SHA string `json:"sha"`
		}
		if err := c.get(ctx, base+"/commits/"+url.PathEscape(meta.DefaultBranch), &commit); err != nil {
			return r, err
		}
		r.Branch, r.Commit = meta.DefaultBranch, commit.SHA
	case "gitlab.com":
		base := "https://gitlab.com/api/v4/projects/" + url.PathEscape(addr.Path)
		var meta struct {
			Visibility    string `json:"visibility"`
			DefaultBranch string `json:"default_branch"`
		}
		if err := c.get(ctx, base, &meta); err != nil {
			return r, err
		}
		if meta.Visibility != "public" || meta.DefaultBranch == "" {
			return r, errors.New("repository harus publik dan memiliki branch")
		}
		var commit struct {
			ID string `json:"id"`
		}
		if err := c.get(ctx, base+"/repository/commits/"+url.PathEscape(meta.DefaultBranch), &commit); err != nil {
			return r, err
		}
		r.Branch, r.Commit = meta.DefaultBranch, commit.ID
	case "bitbucket.org":
		base := "https://api.bitbucket.org/2.0/repositories/" + addr.Path
		var meta struct {
			IsPrivate  *bool `json:"is_private"`
			MainBranch struct {
				Name string `json:"name"`
			} `json:"mainbranch"`
		}
		if err := c.get(ctx, base, &meta); err != nil {
			return r, err
		}
		if meta.IsPrivate == nil || *meta.IsPrivate || meta.MainBranch.Name == "" {
			return r, errors.New("repository harus publik dan memiliki branch")
		}
		var commit struct {
			Hash string `json:"hash"`
		}
		if err := c.get(ctx, base+"/commit/"+url.PathEscape(meta.MainBranch.Name), &commit); err != nil {
			return r, err
		}
		r.Branch, r.Commit = meta.MainBranch.Name, commit.Hash
	default:
		return r, errors.New("platform repository tidak didukung")
	}
	if !commitHash.MatchString(r.Commit) {
		return r, errors.New("commit repository tidak valid")
	}
	return r, nil
}

type repositoryChange struct {
	Path   string `json:"path"`
	Status string `json:"status"`
	Patch  string `json:"patch,omitempty"`
}
type repositoryComparison struct {
	Files     []repositoryChange `json:"files"`
	Truncated bool               `json:"truncated"`
}

func (c repositoryClient) compare(ctx context.Context, addr repositoryAddress, old, latest string) (repositoryComparison, error) {
	result := repositoryComparison{Files: []repositoryChange{}}
	if !commitHash.MatchString(old) || !commitHash.MatchString(latest) {
		return result, errors.New("commit tidak valid")
	}
	if old == latest {
		return result, nil
	}
	switch addr.Host {
	case "github.com":
		var res struct {
			Status string `json:"status"`
			Total  int    `json:"total_commits"`
			Files  []struct {
				Filename string `json:"filename"`
				Status   string `json:"status"`
				Patch    string `json:"patch"`
			} `json:"files"`
		}
		if err := c.get(ctx, "https://api.github.com/repos/"+addr.Path+"/compare/"+old+"..."+latest, &res); err != nil {
			return result, err
		}
		if res.Status != "ahead" {
			return result, errors.New("riwayat commit berubah dan tidak dapat dibandingkan")
		}
		for _, f := range res.Files {
			result.Files = append(result.Files, repositoryChange{f.Filename, f.Status, f.Patch})
			if f.Patch == "" {
				result.Truncated = true
			}
		}
		if len(res.Files) >= 300 || res.Total > 250 {
			result.Truncated = true
		}
	case "gitlab.com":
		var res struct {
			TimedOut bool `json:"compare_timeout"`
			Diffs    []struct {
				Old       string `json:"old_path"`
				New       string `json:"new_path"`
				Diff      string `json:"diff"`
				NewFile   bool   `json:"new_file"`
				Deleted   bool   `json:"deleted_file"`
				TooLarge  bool   `json:"too_large"`
				Collapsed bool   `json:"collapsed"`
			} `json:"diffs"`
		}
		endpoint := "https://gitlab.com/api/v4/projects/" + url.PathEscape(addr.Path) + "/repository/compare?from=" + old + "&to=" + latest + "&straight=true"
		if err := c.get(ctx, endpoint, &res); err != nil {
			return result, err
		}
		result.Truncated = res.TimedOut
		for _, f := range res.Diffs {
			status := "modified"
			if f.NewFile {
				status = "added"
			}
			if f.Deleted {
				status = "deleted"
			}
			path := f.New
			if path == "" {
				path = f.Old
			}
			result.Files = append(result.Files, repositoryChange{path, status, f.Diff})
			if f.TooLarge || f.Collapsed {
				result.Truncated = true
			}
		}
	case "bitbucket.org":
		var res struct {
			Next   string `json:"next"`
			Values []struct {
				Status string `json:"status"`
				New    *struct {
					Path string `json:"path"`
				} `json:"new"`
				Old *struct {
					Path string `json:"path"`
				} `json:"old"`
			} `json:"values"`
		}
		endpoint := "https://api.bitbucket.org/2.0/repositories/" + addr.Path + "/diffstat/" + latest + ".." + old + "?pagelen=100"
		if err := c.get(ctx, endpoint, &res); err != nil {
			return result, err
		}
		for _, f := range res.Values {
			path := ""
			if f.New != nil {
				path = f.New.Path
			} else if f.Old != nil {
				path = f.Old.Path
			}
			result.Files = append(result.Files, repositoryChange{path, f.Status, ""})
		}
		result.Truncated = true
	default:
		return result, errors.New("platform tidak didukung")
	}
	if len(result.Files) > 50 {
		result.Files = result.Files[:50]
		result.Truncated = true
	}
	budget := 60000
	for i := range result.Files {
		if len(result.Files[i].Patch) > budget {
			result.Files[i].Patch = result.Files[i].Patch[:budget]
			result.Truncated = true
		}
		budget -= len(result.Files[i].Patch)
	}
	return result, nil
}

const (
	snapshotMaxFiles      = 5000
	snapshotMaxFileBytes  = 256 * 1024
	snapshotMaxTotalBytes = 2 * 1024 * 1024
	snapshotWorkers       = 8
)

type repositoryFile struct {
	Path      string `json:"path"`
	Status    string `json:"status"`
	Size      int    `json:"size,omitempty"`
	Binary    bool   `json:"binary,omitempty"`
	Truncated bool   `json:"truncated,omitempty"`
	Content   string `json:"content,omitempty"`
}

type repositorySnapshot struct {
	Commit    string           `json:"commit"`
	Files     []repositoryFile `json:"files"`
	Truncated bool             `json:"truncated"`
}

func escapePath(path string) string {
	parts := strings.Split(path, "/")
	for i, part := range parts {
		parts[i] = url.PathEscape(part)
	}
	return strings.Join(parts, "/")
}

func (c repositoryClient) rawFile(ctx context.Context, addr repositoryAddress, commit, path string, limit int) ([]byte, bool, error) {
	var endpoint string
	switch addr.Host {
	case "github.com":
		endpoint = "https://raw.githubusercontent.com/" + addr.Path + "/" + commit + "/" + escapePath(path)
	case "gitlab.com":
		endpoint = "https://gitlab.com/api/v4/projects/" + url.PathEscape(addr.Path) + "/repository/files/" + url.PathEscape(path) + "/raw?ref=" + url.QueryEscape(commit)
	case "bitbucket.org":
		endpoint = "https://api.bitbucket.org/2.0/repositories/" + addr.Path + "/src/" + commit + "/" + escapePath(path)
	default:
		return nil, false, errors.New("platform tidak didukung")
	}
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, endpoint, nil)
	if err != nil {
		return nil, false, err
	}
	req.Header.Set("User-Agent", "TrustBridge")
	raw := &http.Client{Timeout: 10 * time.Second, Transport: c.http.Transport}
	res, err := raw.Do(req)
	if err != nil {
		return nil, false, err
	}
	defer res.Body.Close()
	if res.StatusCode != http.StatusOK {
		return nil, false, fmt.Errorf("berkas tidak dapat diakses (HTTP %d)", res.StatusCode)
	}
	body, err := io.ReadAll(io.LimitReader(res.Body, int64(limit)+1))
	if err != nil {
		return nil, false, err
	}
	truncated := len(body) > limit
	if truncated {
		body = body[:limit]
	}
	return body, truncated, nil
}

func (c repositoryClient) listFiles(ctx context.Context, addr repositoryAddress, commit string) ([]repositoryFile, bool, error) {
	switch addr.Host {
	case "github.com":
		var res struct {
			Tree []struct {
				Path string `json:"path"`
				Type string `json:"type"`
				Size int    `json:"size"`
			} `json:"tree"`
			Truncated bool `json:"truncated"`
		}
		if err := c.get(ctx, "https://api.github.com/repos/"+addr.Path+"/git/trees/"+commit+"?recursive=1", &res); err != nil {
			return nil, false, err
		}
		files := []repositoryFile{}
		for _, entry := range res.Tree {
			if entry.Type == "blob" {
				files = append(files, repositoryFile{Path: entry.Path, Status: "present", Size: entry.Size})
			}
		}
		return files, res.Truncated, nil
	case "gitlab.com":
		files := []repositoryFile{}
		base := "https://gitlab.com/api/v4/projects/" + url.PathEscape(addr.Path) + "/repository/tree?ref=" + url.QueryEscape(commit) + "&recursive=true&per_page=100"
		page := ""
		for i := 0; i < 20; i++ {
			endpoint := base
			if page != "" {
				endpoint += "&page=" + url.QueryEscape(page)
			}
			var entries []struct {
				Path string `json:"path"`
				Type string `json:"type"`
			}
			header, err := c.getWithHeader(ctx, endpoint, &entries)
			if err != nil {
				return nil, false, err
			}
			for _, entry := range entries {
				if entry.Type == "blob" {
					files = append(files, repositoryFile{Path: entry.Path, Status: "present"})
				}
			}
			page = header.Get("X-Next-Page")
			if page == "" {
				return files, false, nil
			}
		}
		return files, true, nil
	case "bitbucket.org":
		files := []repositoryFile{}
		queue := []string{""}
		requests := 0
		for len(queue) > 0 {
			dir := queue[0]
			queue = queue[1:]
			endpoint := "https://api.bitbucket.org/2.0/repositories/" + addr.Path + "/src/" + commit + "/"
			if dir != "" {
				endpoint += escapePath(dir) + "/"
			}
			endpoint += "?pagelen=100"
			for endpoint != "" {
				if requests >= 40 {
					return files, true, nil
				}
				requests++
				var res struct {
					Next   string `json:"next"`
					Values []struct {
						Path string `json:"path"`
						Type string `json:"type"`
						Size int    `json:"size"`
					} `json:"values"`
				}
				if err := c.get(ctx, endpoint, &res); err != nil {
					return nil, false, err
				}
				for _, entry := range res.Values {
					switch entry.Type {
					case "commit_file":
						files = append(files, repositoryFile{Path: entry.Path, Status: "present", Size: entry.Size})
					case "commit_directory":
						queue = append(queue, entry.Path)
					}
				}
				endpoint = res.Next
			}
		}
		return files, false, nil
	default:
		return nil, false, errors.New("platform tidak didukung")
	}
}

func (c repositoryClient) fetchSnapshotContents(ctx context.Context, addr repositoryAddress, commit string, files []repositoryFile) {
	if len(files) == 0 {
		return
	}
	jobs := make(chan int)
	var wg sync.WaitGroup
	var mu sync.Mutex
	remaining := snapshotMaxTotalBytes
	workers := snapshotWorkers
	if len(files) < workers {
		workers = len(files)
	}
	for i := 0; i < workers; i++ {
		wg.Add(1)
		go func() {
			defer wg.Done()
			for index := range jobs {
				f := &files[index]
				if f.Size > snapshotMaxFileBytes {
					f.Truncated = true
					continue
				}
				mu.Lock()
				if remaining <= 0 {
					mu.Unlock()
					f.Truncated = true
					continue
				}
				reserve := snapshotMaxFileBytes
				if reserve > remaining {
					reserve = remaining
				}
				remaining -= reserve
				mu.Unlock()
				data, cut, err := c.rawFile(ctx, addr, commit, f.Path, reserve)
				if err != nil {
					mu.Lock()
					remaining += reserve
					mu.Unlock()
					f.Truncated = true
					continue
				}
				mu.Lock()
				remaining += reserve - len(data)
				mu.Unlock()
				if bytes.IndexByte(data, 0) >= 0 || !utf8.Valid(data) {
					f.Binary = true
					if f.Size == 0 {
						f.Size = len(data)
					}
					continue
				}
				if f.Size == 0 {
					f.Size = len(data)
				}
				f.Content = string(data)
				if cut {
					f.Truncated = true
				}
			}
		}()
	}
	for i := range files {
		if ctx.Err() != nil {
			break
		}
		jobs <- i
	}
	close(jobs)
	wg.Wait()
	if ctx.Err() != nil {
		for i := range files {
			if files[i].Content == "" && !files[i].Binary && !files[i].Truncated {
				files[i].Truncated = true
			}
		}
	}
}

func (c repositoryClient) snapshot(ctx context.Context, addr repositoryAddress, commit string) (repositorySnapshot, error) {
	result := repositorySnapshot{Commit: commit, Files: []repositoryFile{}}
	if !commitHash.MatchString(commit) {
		return result, errors.New("commit tidak valid")
	}
	files, truncated, err := c.listFiles(ctx, addr, commit)
	if err != nil {
		return result, err
	}
	sort.Slice(files, func(i, j int) bool { return files[i].Path < files[j].Path })
	if len(files) > snapshotMaxFiles {
		files = files[:snapshotMaxFiles]
		truncated = true
	}
	result.Truncated = truncated
	result.Files = files
	c.fetchSnapshotContents(ctx, addr, commit, result.Files)
	return result, nil
}
