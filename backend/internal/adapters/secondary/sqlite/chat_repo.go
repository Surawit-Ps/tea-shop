package sqlite

import (
	"context"
	"errors"
	"slices"

	"gorm.io/gorm"

	"shopbot/internal/core/domain"
)

type ChatRepo struct{ db *gorm.DB }

func NewChatRepo(db *DB) *ChatRepo { return &ChatRepo{db: db.RW} }

// EnsureSession creates the session or checks that it belongs to the same actor,
// so one user cannot read another user's conversation by guessing its id.
func (r *ChatRepo) EnsureSession(ctx context.Context, id string, actor domain.Actor) error {
	var s chatSessionModel
	err := r.db.WithContext(ctx).First(&s, "id = ?", id).Error
	if errors.Is(err, gorm.ErrRecordNotFound) {
		return r.db.WithContext(ctx).Create(&chatSessionModel{ID: id, Role: string(actor.Role), CustomerID: actor.CustomerID}).Error
	}
	if err != nil {
		return err
	}
	if domain.Role(s.Role) != actor.Role || s.CustomerID != actor.CustomerID {
		return domain.ErrForbidden
	}
	return nil
}

func (r *ChatRepo) Append(ctx context.Context, sessionID string, msgs ...domain.Message) error {
	if len(msgs) == 0 {
		return nil
	}
	ms := make([]chatMessageModel, len(msgs))
	for i, m := range msgs {
		ms[i] = chatMessageModel{SessionID: sessionID, Role: m.Role, Content: m.Content}
	}
	return r.db.WithContext(ctx).Create(&ms).Error
}

func (r *ChatRepo) Recent(ctx context.Context, sessionID string, limit int) ([]domain.Message, error) {
	var ms []chatMessageModel
	if err := r.db.WithContext(ctx).Where("session_id = ?", sessionID).Order("id DESC").Limit(limit).Find(&ms).Error; err != nil {
		return nil, err
	}
	slices.Reverse(ms)
	out := make([]domain.Message, len(ms))
	for i, m := range ms {
		out[i] = domain.Message{Role: m.Role, Content: m.Content}
	}
	return out, nil
}
