// Package sqlite implements the outbound ports with GORM on SQLite
// (github.com/glebarez/sqlite: pure Go, no CGO).
package sqlite

import (
	"errors"
	"fmt"
	"log"
	"net/url"
	"os"
	"strings"
	"time"

	"github.com/glebarez/sqlite"
	"gorm.io/gorm"
	"gorm.io/gorm/logger"

	"shopbot/internal/core/domain"
)

// DB holds a read-write GORM handle for the app and a read-only one for model-generated SQL.
type DB struct {
	RW *gorm.DB
	RO *gorm.DB
}

func Open(path string) (*DB, error) {
	cfg := &gorm.Config{
		Logger: logger.New(log.New(os.Stderr, "", log.LstdFlags), logger.Config{
			SlowThreshold:             200 * time.Millisecond,
			LogLevel:                  logger.Warn,
			IgnoreRecordNotFoundError: true, // "not found" is a normal outcome, mapped to domain.ErrNotFound
		}),
		// UTC, whole seconds: timestamps stay readable and comparable with SQLite date functions.
		NowFunc: func() time.Time { return time.Now().UTC().Truncate(time.Second) },
	}
	rw, err := gorm.Open(sqlite.Open(dsn(path, false)), cfg)
	if err != nil {
		return nil, err
	}
	rwSQL, err := rw.DB()
	if err != nil {
		return nil, err
	}
	// SQLite allows one writer; a single connection avoids SQLITE_BUSY between our own goroutines.
	rwSQL.SetMaxOpenConns(1)
	if err := rw.AutoMigrate(allModels...); err != nil {
		rwSQL.Close()
		return nil, fmt.Errorf("migrate: %w", err)
	}

	ro, err := gorm.Open(sqlite.Open(dsn(path, true)), cfg)
	if err != nil {
		rwSQL.Close()
		return nil, err
	}
	roSQL, err := ro.DB()
	if err != nil {
		rwSQL.Close()
		return nil, err
	}
	roSQL.SetMaxOpenConns(4)
	return &DB{RW: rw, RO: ro}, nil
}

func (d *DB) Close() error {
	var errs []error
	for _, g := range []*gorm.DB{d.RO, d.RW} {
		if s, err := g.DB(); err == nil {
			errs = append(errs, s.Close())
		}
	}
	return errors.Join(errs...)
}

func dsn(path string, readOnly bool) string {
	q := url.Values{}
	q.Add("_pragma", "busy_timeout(5000)")
	q.Add("_pragma", "foreign_keys(1)")
	q.Set("_time_format", "sqlite") // "YYYY-MM-DD HH:MM:SS+00:00", understood by date()/datetime()
	if readOnly {
		q.Set("mode", "ro")
		q.Add("_pragma", "query_only(1)")
	} else {
		q.Add("_pragma", "journal_mode(WAL)")
	}
	return "file:" + path + "?" + q.Encode()
}

func notFound(err error) error {
	if errors.Is(err, gorm.ErrRecordNotFound) {
		return domain.ErrNotFound
	}
	return err
}

func uniqueErr(err error, what string) error {
	if err != nil && strings.Contains(err.Error(), "UNIQUE constraint failed") {
		return fmt.Errorf("%w: %s already exists", domain.ErrConflict, what)
	}
	return err
}

func foreignKeyErr(err error, msg string) error {
	if err != nil && strings.Contains(err.Error(), "FOREIGN KEY constraint failed") {
		return domain.Invalid("%s", msg)
	}
	return err
}

func mustAffect(res *gorm.DB) error {
	if res.Error != nil {
		return res.Error
	}
	if res.RowsAffected == 0 {
		return domain.ErrNotFound
	}
	return nil
}
