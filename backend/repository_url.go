package main

import (
	"errors"
	"net/url"
	"regexp"
	"strings"
)

type repositoryAddress struct {
	Host string
	Path string
}

var repositoryPart = regexp.MustCompile(`^[A-Za-z0-9_][A-Za-z0-9_.-]*$`)

func parseRepositoryAddress(raw string) (repositoryAddress, error) {
	invalid := errors.New("gunakan URL repository publik GitHub, GitLab, atau Bitbucket")
	u, err := url.Parse(strings.TrimSpace(raw))
	if err != nil || u.Scheme != "https" || u.User != nil || u.Port() != "" || u.RawQuery != "" || u.Fragment != "" {
		return repositoryAddress{}, invalid
	}
	host := strings.ToLower(u.Hostname())
	if host != "github.com" && host != "gitlab.com" && host != "bitbucket.org" {
		return repositoryAddress{}, invalid
	}
	path := strings.TrimSuffix(strings.Trim(u.Path, "/"), ".git")
	parts := strings.Split(path, "/")
	if len(parts) < 2 || len(parts) > 10 || host != "gitlab.com" && len(parts) != 2 {
		return repositoryAddress{}, invalid
	}
	for _, part := range parts {
		if !repositoryPart.MatchString(part) || part == "." || part == ".." {
			return repositoryAddress{}, invalid
		}
	}
	return repositoryAddress{Host: host, Path: strings.Join(parts, "/")}, nil
}
