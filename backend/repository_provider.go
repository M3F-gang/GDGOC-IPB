package main

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"net/url"
	"regexp"
	"time"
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
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, endpoint, nil)
	if err != nil {
		return err
	}
	req.Header.Set("Accept", "application/json")
	req.Header.Set("User-Agent", "TrustBridge")
	res, err := c.http.Do(req)
	if err != nil {
		return errors.New("repository tidak dapat dihubungi")
	}
	defer res.Body.Close()
	if res.StatusCode != http.StatusOK {
		return fmt.Errorf("repository tidak dapat diakses secara publik (HTTP %d)", res.StatusCode)
	}
	limited := io.LimitReader(res.Body, 2*1024*1024+1)
	body, err := io.ReadAll(limited)
	if err != nil || len(body) > 2*1024*1024 {
		return errors.New("respons repository terlalu besar")
	}
	if err = json.Unmarshal(body, out); err != nil {
		return errors.New("respons repository tidak valid")
	}
	return nil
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
