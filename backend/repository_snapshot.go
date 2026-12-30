package main

import (
	"context"
	"encoding/json"
	"log/slog"
	"strings"
	"time"
)

type repositoryFileMeta struct {
	Path      string `json:"path"`
	Status    string `json:"status"`
	Size      int    `json:"size,omitempty"`
	Binary    bool   `json:"binary,omitempty"`
	Truncated bool   `json:"truncated,omitempty"`
}

func snapshotMetadata(files []repositoryFile) []repositoryFileMeta {
	meta := make([]repositoryFileMeta, 0, len(files))
	for _, file := range files {
		meta = append(meta, repositoryFileMeta{Path: file.Path, Status: file.Status, Size: file.Size, Binary: file.Binary, Truncated: file.Truncated})
	}
	return meta
}

func decodeSnapshot(data []byte) (repositorySnapshot, error) {
	snapshot := repositorySnapshot{Files: []repositoryFile{}}
	if len(data) == 0 {
		return snapshot, nil
	}
	err := json.Unmarshal(data, &snapshot)
	if snapshot.Files == nil {
		snapshot.Files = []repositoryFile{}
	}
	return snapshot, err
}

func captureRepositorySnapshot(ctx context.Context, addr repositoryAddress, commit string) []byte {
	snapshotCtx, cancel := context.WithTimeout(ctx, 30*time.Second)
	defer cancel()
	snapshot, err := newRepositoryClient().snapshot(snapshotCtx, addr, commit)
	if err != nil {
		slog.Warn("repository snapshot failed", "host", addr.Host, "path", addr.Path, "commit", commit, "error", err)
		return nil
	}
	data, err := json.Marshal(snapshot)
	if err != nil {
		slog.Warn("repository snapshot encode failed", "commit", commit, "error", err)
		return nil
	}
	return data
}

func sensitiveRepositoryPath(path string) bool {
	lower := strings.ToLower(path)
	return strings.Contains(lower, ".env") || strings.HasSuffix(lower, ".pem") || strings.HasSuffix(lower, ".key")
}
