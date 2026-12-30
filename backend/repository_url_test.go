package main

import "testing"

func TestRepositoryAddress(t *testing.T) {
	for _, input := range []string{"https://github.com/team/project", "https://gitlab.com/group/subgroup/project.git", "https://bitbucket.org/team/project"} {
		if _, err := parseRepositoryAddress(input); err != nil {
			t.Errorf("valid address %q: %v", input, err)
		}
	}
	for _, input := range []string{"http://github.com/a/b", "https://github.com.evil.test/a/b", "https://user@github.com/a/b", "https://github.com/a/b?token=x", "https://github.com/a/../b", "https://127.0.0.1/a/b", "https://github.com/a/b/tree/main"} {
		if _, err := parseRepositoryAddress(input); err == nil {
			t.Errorf("accepted invalid address %q", input)
		}
	}
}
