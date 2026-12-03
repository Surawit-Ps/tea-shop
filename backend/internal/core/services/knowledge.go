package services

import (
	"context"
	"errors"
	"fmt"
	"strings"
	"unicode/utf8"

	"shopbot/internal/core/domain"
	"shopbot/internal/core/ports"
)

const (
	chunkSize    = 600 // runes
	chunkOverlap = 120
	minScore     = 0.15
)

// knowledgeService is the RAG side: chunk → embed → store → retrieve.
type knowledgeService struct {
	docs     ports.DocumentRepository
	embedder ports.Embedder
}

func NewKnowledgeService(d ports.DocumentRepository, e ports.Embedder) ports.KnowledgeService {
	return &knowledgeService{docs: d, embedder: e}
}

func (s *knowledgeService) AddDocument(ctx context.Context, d *domain.Document) error {
	d.Title, d.Content = strings.TrimSpace(d.Title), strings.TrimSpace(d.Content)
	if d.Title == "" || d.Content == "" {
		return domain.Invalid("title and content are required")
	}
	if d.Audience == "" {
		d.Audience = domain.AudiencePublic
	}
	if !d.Audience.Valid() {
		return domain.Invalid("audience must be public or internal")
	}
	if d.Source == "" {
		d.Source = "manual"
	}
	chunks, err := s.embed(ctx, d)
	if err != nil {
		return err
	}
	d.Chunks = len(chunks)
	return s.docs.Create(ctx, d, chunks, s.embedder.Model())
}

func (s *knowledgeService) ListDocuments(ctx context.Context) ([]domain.Document, error) {
	return s.docs.List(ctx)
}

func (s *knowledgeService) DeleteDocument(ctx context.Context, id int64) error {
	return s.docs.Delete(ctx, id)
}

// Reindex re-embeds every document with the current embedder (e.g. after switching models).
func (s *knowledgeService) Reindex(ctx context.Context) (int, error) {
	all, err := s.docs.All(ctx)
	if err != nil {
		return 0, err
	}
	for i := range all {
		chunks, err := s.embed(ctx, &all[i])
		if err != nil {
			return i, fmt.Errorf("document %d: %w", all[i].ID, err)
		}
		if err := s.docs.ReplaceChunks(ctx, all[i].ID, chunks, s.embedder.Model()); err != nil {
			return i, err
		}
	}
	return len(all), nil
}

const productSourcePrefix = "product:"

func productSource(id int64) string { return fmt.Sprintf("%s%d", productSourcePrefix, id) }

// IndexProduct stores a public product description so customers can search semantically.
// Live numbers such as stock are left to NL2SQL.
func (s *knowledgeService) IndexProduct(ctx context.Context, p *domain.Product) error {
	if err := s.RemoveProduct(ctx, p.ID); err != nil {
		return err
	}
	if !p.IsActive {
		return nil
	}
	content := fmt.Sprintf("สินค้า (product): %s\nรหัสสินค้า (SKU): %s\nหมวดหมู่ (category): %s\nราคา (price): %.2f บาท\nรายละเอียด: %s",
		p.Name, p.SKU, p.CategoryName, p.Price, p.Description)
	return s.AddDocument(ctx, &domain.Document{
		Title: p.Name, Content: content, Audience: domain.AudiencePublic, Source: productSource(p.ID),
	})
}

func (s *knowledgeService) RemoveProduct(ctx context.Context, productID int64) error {
	d, err := s.docs.GetBySource(ctx, productSource(productID))
	if errors.Is(err, domain.ErrNotFound) {
		return nil
	}
	if err != nil {
		return err
	}
	return s.docs.Delete(ctx, d.ID)
}

func (s *knowledgeService) Search(ctx context.Context, actor domain.Actor, query string, topK int) ([]domain.ScoredChunk, error) {
	if strings.TrimSpace(query) == "" {
		return nil, domain.Invalid("query is required")
	}
	if topK <= 0 || topK > 20 {
		topK = 5
	}
	vecs, err := s.embedder.Embed(ctx, []string{query})
	if err != nil {
		return nil, err
	}
	hits, err := s.docs.Search(ctx, vecs[0], domain.AudiencesFor(actor), s.embedder.Model(), topK)
	if err != nil {
		return nil, err
	}
	out := hits[:0]
	for _, h := range hits {
		if h.Score >= minScore {
			out = append(out, h)
		}
	}
	return out, nil
}

func (s *knowledgeService) embed(ctx context.Context, d *domain.Document) ([]domain.Chunk, error) {
	texts := ChunkText(d.Content, chunkSize, chunkOverlap)
	inputs := make([]string, len(texts))
	for i, t := range texts {
		inputs[i] = d.Title + "\n" + t // the title gives each chunk context
	}
	vecs, err := s.embedder.Embed(ctx, inputs)
	if err != nil {
		return nil, fmt.Errorf("embed: %w", err)
	}
	chunks := make([]domain.Chunk, len(texts))
	for i := range texts {
		chunks[i] = domain.Chunk{Index: i, Content: texts[i], Embedding: vecs[i]}
	}
	return chunks, nil
}

// ChunkText splits text into overlapping windows of about size runes, preferring
// to cut at paragraph, line or sentence/space boundaries (works for Thai too).
func ChunkText(text string, size, overlap int) []string {
	text = strings.TrimSpace(text)
	if utf8.RuneCountInString(text) <= size {
		return []string{text}
	}
	runes := []rune(text)
	var chunks []string
	for start := 0; start < len(runes); {
		end := start + size
		if end >= len(runes) {
			chunks = append(chunks, strings.TrimSpace(string(runes[start:])))
			break
		}
		end = cutPoint(runes, start, end)
		chunks = append(chunks, strings.TrimSpace(string(runes[start:end])))
		next := end - overlap
		if next <= start {
			next = end
		}
		start = next
	}
	return chunks
}

func cutPoint(r []rune, start, end int) int {
	floor := start + (end-start)/2
	for _, seps := range []string{"\n\n", "\n", ".!?。", " "} {
		for i := end; i > floor; i-- {
			if seps == "\n\n" {
				if r[i-1] == '\n' && i >= 2 && r[i-2] == '\n' {
					return i
				}
				continue
			}
			if strings.ContainsRune(seps, r[i-1]) {
				return i
			}
		}
	}
	return end
}
