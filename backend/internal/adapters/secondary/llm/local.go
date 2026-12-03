package llm

import (
	"context"
	"hash/fnv"
	"math"
	"strings"
	"unicode"

	"shopbot/internal/core/domain"
	"shopbot/internal/core/ports"
)

// Disabled is used when no LLM is configured; services fall back gracefully.
type Disabled struct{}

func (Disabled) Available() bool { return false }
func (Disabled) Complete(context.Context, []domain.Message, ports.CompletionOptions) (string, error) {
	return "", domain.ErrLLMUnavailable
}

// HashEmbedder is an offline embedder: hashed character n-grams (2–3) plus words.
// Character n-grams work for Thai, which has no spaces between words. It is lexical,
// not semantic, but lets RAG run with zero external dependencies (dev, tests, demos).
type HashEmbedder struct{ Dim int }

func NewHashEmbedder() *HashEmbedder { return &HashEmbedder{Dim: 1024} }

func (h *HashEmbedder) Model() string { return "local:hash-ngram-1024" }

func (h *HashEmbedder) Embed(_ context.Context, texts []string) ([][]float32, error) {
	out := make([][]float32, len(texts))
	for i, t := range texts {
		out[i] = h.vector(t)
	}
	return out, nil
}

func (h *HashEmbedder) vector(text string) []float32 {
	v := make([]float32, h.Dim)
	add := func(s string, w float32) {
		f := fnv.New32a()
		f.Write([]byte(s))
		sum := f.Sum32()
		sign := float32(1)
		if sum&1 == 1 {
			sign = -1
		}
		v[(sum>>1)%uint32(h.Dim)] += sign * w
	}
	text = strings.ToLower(text)
	for _, word := range strings.FieldsFunc(text, func(r rune) bool { return !unicode.IsLetter(r) && !unicode.IsDigit(r) && !unicode.Is(unicode.Mn, r) }) {
		add("w:"+word, 1.5)
		r := []rune(word)
		for n := 2; n <= 3; n++ {
			for i := 0; i+n <= len(r); i++ {
				add(string(r[i:i+n]), 1)
			}
		}
	}
	var s float64
	for _, x := range v {
		s += float64(x) * float64(x)
	}
	if s > 0 {
		inv := float32(1 / math.Sqrt(s))
		for i := range v {
			v[i] *= inv
		}
	}
	return v
}
