package storage

import (
	"context"
	"os"
	"path/filepath"
	"testing"
)

func TestLocalSaveDelete(t *testing.T) {
	dir := t.TempDir()
	l, err := NewLocal(dir, "/uploads")
	if err != nil {
		t.Fatal(err)
	}
	ctx := context.Background()
	url, err := l.Save(ctx, "products/1-abc.png", "image/png", []byte("x"))
	if err != nil {
		t.Fatal(err)
	}
	if url != "/uploads/products/1-abc.png" {
		t.Fatalf("url = %s", url)
	}
	if _, err := os.Stat(filepath.Join(dir, "products", "1-abc.png")); err != nil {
		t.Fatal(err)
	}
	if err := l.Delete(ctx, url); err != nil {
		t.Fatal(err)
	}
	if _, err := os.Stat(filepath.Join(dir, "products", "1-abc.png")); !os.IsNotExist(err) {
		t.Fatal("file not deleted")
	}
	// Bundled or external images are not ours to delete.
	if err := l.Delete(ctx, "/static/products/tea-001.svg"); err != nil {
		t.Fatal(err)
	}
	// Keys cannot escape the upload directory.
	if _, err := l.Save(ctx, "../../etc/x.png", "image/png", []byte("x")); err == nil {
		if _, statErr := os.Stat(filepath.Join(dir, "..", "..", "etc", "x.png")); statErr == nil {
			t.Fatal("path traversal wrote outside the upload dir")
		}
	}
}
