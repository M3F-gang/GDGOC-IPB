package main

import (
	"testing"

	"github.com/pressly/goose/v3"
)

func TestEmbeddedMigrations(t *testing.T) {
	goose.SetBaseFS(files)
	t.Cleanup(func() { goose.SetBaseFS(nil) })
	// Goose rejects duplicate versions while sorting the embedded migration files.
	if _, err := goose.CollectMigrations("migrations", 0, goose.MaxVersion); err != nil {
		t.Fatal(err)
	}
}
