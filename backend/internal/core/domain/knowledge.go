package domain

import "time"

// Audience controls who may retrieve a knowledge document.
type Audience string

const (
	AudiencePublic   Audience = "public"   // customers and staff
	AudienceInternal Audience = "internal" // staff only
)

// Valid reports whether the audience is known.
func (a Audience) Valid() bool { return a == AudiencePublic || a == AudienceInternal }

// AudiencesFor returns the audiences an actor may read.
func AudiencesFor(a Actor) []Audience {
	if a.IsAdmin() {
		return []Audience{AudiencePublic, AudienceInternal}
	}
	return []Audience{AudiencePublic}
}

// Document is a piece of shop knowledge used by RAG (policies, FAQ, SOPs, products).
type Document struct {
	ID        int64     `json:"id"`
	Title     string    `json:"title"`
	Content   string    `json:"content"`
	Audience  Audience  `json:"audience"`
	Source    string    `json:"source"` // e.g. "manual", "product:12"
	Chunks    int       `json:"chunks"`
	CreatedAt time.Time `json:"created_at"`
}

// Chunk is an embedded slice of a document.
type Chunk struct {
	ID         int64
	DocumentID int64
	Index      int
	Content    string
	Embedding  []float32
}

// ScoredChunk is a retrieval hit.
type ScoredChunk struct {
	DocumentID int64    `json:"document_id"`
	Title      string   `json:"title"`
	Audience   Audience `json:"audience"`
	Source     string   `json:"source"` // "manual" or "product:<id>"
	Content    string   `json:"content"`
	Score      float64  `json:"score"`
}

// ProductHint is a product that semantic search found relevant to a question.
// The chatbot passes these to NL2SQL so questions about properties that are not in
// product names ("ชาไม่มีคาเฟอีน") can still be answered with live data.
type ProductHint struct {
	ID   int64
	Name string
}
