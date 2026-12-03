// Package storage implements ports.ImageStorage.
package storage

import (
	"context"
	"fmt"
	"os"
	"path"
	"path/filepath"
	"strings"
)

// Local keeps files on disk under Dir and serves them at URLPrefix (e.g. /uploads).
// Swap for an S3/GCS adapter in production without touching the core.
type Local struct {
	Dir       string
	URLPrefix string
}

func NewLocal(dir, urlPrefix string) (*Local, error) {
	if err := os.MkdirAll(dir, 0o755); err != nil {
		return nil, err
	}
	return &Local{Dir: dir, URLPrefix: strings.TrimRight(urlPrefix, "/")}, nil
}

func (l *Local) Save(_ context.Context, key, _ string, data []byte) (string, error) {
	full, err := l.path(key)
	if err != nil {
		return "", err
	}
	if err := os.MkdirAll(filepath.Dir(full), 0o755); err != nil {
		return "", err
	}
	if err := os.WriteFile(full, data, 0o644); err != nil {
		return "", err
	}
	return l.URLPrefix + "/" + path.Clean(key), nil
}

func (l *Local) Delete(_ context.Context, url string) error {
	key, ok := strings.CutPrefix(url, l.URLPrefix+"/")
	if !ok {
		return nil // not ours (e.g. bundled /static image or an external URL)
	}
	full, err := l.path(key)
	if err != nil {
		return err
	}
	if err := os.Remove(full); err != nil && !os.IsNotExist(err) {
		return err
	}
	return nil
}

// path resolves key inside Dir and refuses anything that escapes it.
func (l *Local) path(key string) (string, error) {
	clean := path.Clean("/" + key)[1:]
	if clean == "" || strings.Contains(clean, "..") {
		return "", fmt.Errorf("invalid storage key %q", key)
	}
	return filepath.Join(l.Dir, filepath.FromSlash(clean)), nil
}
