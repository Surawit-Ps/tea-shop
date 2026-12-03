package sqlite

import (
	"context"
	"encoding/binary"
	"math"
	"sort"
	"time"

	"gorm.io/gorm"

	"shopbot/internal/core/domain"
)

// DocumentRepo stores documents and their embeddings. Vectors live in a BLOB column
// and are scored in Go (brute-force cosine), which is plenty for a shop-sized corpus.
// Swap this adapter for sqlite-vec / pgvector / Qdrant when the corpus grows.
type DocumentRepo struct{ db *gorm.DB }

func NewDocumentRepo(db *DB) *DocumentRepo { return &DocumentRepo{db: db.RW} }

func toChunkModels(docID int64, chunks []domain.Chunk, model string) []chunkModel {
	out := make([]chunkModel, len(chunks))
	for i, c := range chunks {
		out[i] = chunkModel{DocumentID: docID, ChunkIndex: c.Index, Content: c.Content, Embedding: encodeVector(c.Embedding), Model: model}
	}
	return out
}

func (r *DocumentRepo) Create(ctx context.Context, d *domain.Document, chunks []domain.Chunk, model string) error {
	m := documentModel{Title: d.Title, Content: d.Content, Audience: string(d.Audience), Source: d.Source,
		Chunks: toChunkModels(0, chunks, model)}
	if err := r.db.WithContext(ctx).Create(&m).Error; err != nil { // inserts chunks in the same transaction
		return err
	}
	d.ID, d.CreatedAt = m.ID, m.CreatedAt
	return nil
}

func (r *DocumentRepo) ReplaceChunks(ctx context.Context, docID int64, chunks []domain.Chunk, model string) error {
	return r.db.WithContext(ctx).Transaction(func(tx *gorm.DB) error {
		if err := tx.Where("document_id = ?", docID).Delete(&chunkModel{}).Error; err != nil {
			return err
		}
		if len(chunks) == 0 {
			return nil
		}
		ms := toChunkModels(docID, chunks, model)
		return tx.Create(&ms).Error
	})
}

type documentRow struct {
	ID         int64
	Title      string
	Content    string
	Audience   string
	Source     string
	CreatedAt  time.Time
	ChunkCount int
}

func (r *DocumentRepo) query(ctx context.Context, scope func(*gorm.DB) *gorm.DB) ([]domain.Document, error) {
	var rows []documentRow
	q := r.db.WithContext(ctx).Model(&documentModel{}).
		Select("documents.*, (SELECT COUNT(*) FROM document_chunks c WHERE c.document_id = documents.id) AS chunk_count")
	if err := scope(q).Order("documents.id").Scan(&rows).Error; err != nil {
		return nil, err
	}
	out := make([]domain.Document, len(rows))
	for i, m := range rows {
		out[i] = domain.Document{ID: m.ID, Title: m.Title, Content: m.Content, Audience: domain.Audience(m.Audience),
			Source: m.Source, Chunks: m.ChunkCount, CreatedAt: m.CreatedAt}
	}
	return out, nil
}

// List returns manually added documents (product documents are managed via the catalog).
func (r *DocumentRepo) List(ctx context.Context) ([]domain.Document, error) {
	return r.query(ctx, func(q *gorm.DB) *gorm.DB { return q.Where("source NOT LIKE ?", "product:%") })
}

func (r *DocumentRepo) All(ctx context.Context) ([]domain.Document, error) {
	return r.query(ctx, func(q *gorm.DB) *gorm.DB { return q })
}

func (r *DocumentRepo) GetBySource(ctx context.Context, source string) (*domain.Document, error) {
	docs, err := r.query(ctx, func(q *gorm.DB) *gorm.DB { return q.Where("source = ?", source).Limit(1) })
	if err != nil {
		return nil, err
	}
	if len(docs) == 0 {
		return nil, domain.ErrNotFound
	}
	return &docs[0], nil
}

func (r *DocumentRepo) Delete(ctx context.Context, id int64) error {
	return mustAffect(r.db.WithContext(ctx).Delete(&documentModel{}, id)) // chunks cascade
}

func (r *DocumentRepo) CountChunks(ctx context.Context, model string) (int, error) {
	var n int64
	err := r.db.WithContext(ctx).Model(&chunkModel{}).Where("model = ?", model).Count(&n).Error
	return int(n), err
}

func (r *DocumentRepo) Search(ctx context.Context, query []float32, audiences []domain.Audience, model string, topK int) ([]domain.ScoredChunk, error) {
	var rows []struct {
		DocumentID int64
		Title      string
		Audience   string
		Source     string
		Content    string
		Embedding  []byte
	}
	err := r.db.WithContext(ctx).Table("document_chunks AS c").
		Select("c.document_id, d.title, d.audience, d.source, c.content, c.embedding").
		Joins("JOIN documents d ON d.id = c.document_id").
		Where("c.model = ? AND d.audience IN ?", model, audiences).
		Scan(&rows).Error
	if err != nil {
		return nil, err
	}
	qn := norm(query)
	hits := make([]domain.ScoredChunk, 0, len(rows))
	for _, row := range rows {
		hits = append(hits, domain.ScoredChunk{
			DocumentID: row.DocumentID, Title: row.Title, Audience: domain.Audience(row.Audience), Source: row.Source,
			Content: row.Content, Score: cosine(query, qn, decodeVector(row.Embedding)),
		})
	}
	sort.Slice(hits, func(i, j int) bool { return hits[i].Score > hits[j].Score })
	if len(hits) > topK {
		hits = hits[:topK]
	}
	return hits, nil
}

func encodeVector(v []float32) []byte {
	b := make([]byte, 4*len(v))
	for i, f := range v {
		binary.LittleEndian.PutUint32(b[i*4:], math.Float32bits(f))
	}
	return b
}

func decodeVector(b []byte) []float32 {
	v := make([]float32, len(b)/4)
	for i := range v {
		v[i] = math.Float32frombits(binary.LittleEndian.Uint32(b[i*4:]))
	}
	return v
}

func norm(v []float32) float64 {
	var s float64
	for _, f := range v {
		s += float64(f) * float64(f)
	}
	return math.Sqrt(s)
}

func cosine(q []float32, qn float64, v []float32) float64 {
	if len(q) != len(v) || qn == 0 {
		return 0
	}
	var dot float64
	for i := range q {
		dot += float64(q[i]) * float64(v[i])
	}
	vn := norm(v)
	if vn == 0 {
		return 0
	}
	return dot / (qn * vn)
}
