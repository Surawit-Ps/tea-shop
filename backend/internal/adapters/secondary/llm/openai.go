// Package llm implements the LLM and Embedder ports.
package llm

import (
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"strings"
	"time"

	"shopbot/internal/core/domain"
	"shopbot/internal/core/ports"
)

// OpenAI talks to any OpenAI-compatible API: OpenAI, Azure-compatible gateways,
// Ollama (http://localhost:11434/v1), vLLM, LM Studio, OpenRouter, Typhoon, ...
type OpenAI struct {
	baseURL        string
	apiKey         string
	chatModel      string
	embeddingModel string
	http           *http.Client
}

func NewOpenAI(baseURL, apiKey, chatModel, embeddingModel string) *OpenAI {
	return &OpenAI{
		baseURL:        strings.TrimRight(baseURL, "/"),
		apiKey:         apiKey,
		chatModel:      chatModel,
		embeddingModel: embeddingModel,
		http:           &http.Client{Timeout: 120 * time.Second},
	}
}

func (o *OpenAI) Available() bool { return true }

func (o *OpenAI) Complete(ctx context.Context, msgs []domain.Message, opts ports.CompletionOptions) (string, error) {
	body := map[string]any{
		"model":       o.chatModel,
		"messages":    msgs,
		"temperature": opts.Temperature,
	}
	if opts.MaxTokens > 0 {
		body["max_tokens"] = opts.MaxTokens
	}
	if opts.JSON {
		body["response_format"] = map[string]string{"type": "json_object"}
	}
	var out struct {
		Choices []struct {
			Message struct {
				Content string `json:"content"`
			} `json:"message"`
		} `json:"choices"`
	}
	if err := o.post(ctx, "/chat/completions", body, &out); err != nil {
		return "", err
	}
	if len(out.Choices) == 0 {
		return "", fmt.Errorf("llm: empty response")
	}
	return out.Choices[0].Message.Content, nil
}

// Embedder returns the embedding side of the same API.
func (o *OpenAI) Embedder() ports.Embedder { return openAIEmbedder{o} }

type openAIEmbedder struct{ o *OpenAI }

func (e openAIEmbedder) Model() string { return "openai:" + e.o.embeddingModel }

func (e openAIEmbedder) Embed(ctx context.Context, texts []string) ([][]float32, error) {
	const batch = 64
	out := make([][]float32, 0, len(texts))
	for start := 0; start < len(texts); start += batch {
		end := min(start+batch, len(texts))
		var resp struct {
			Data []struct {
				Index     int       `json:"index"`
				Embedding []float32 `json:"embedding"`
			} `json:"data"`
		}
		if err := e.o.post(ctx, "/embeddings", map[string]any{"model": e.o.embeddingModel, "input": texts[start:end]}, &resp); err != nil {
			return nil, err
		}
		if len(resp.Data) != end-start {
			return nil, fmt.Errorf("embeddings: expected %d vectors, got %d", end-start, len(resp.Data))
		}
		vecs := make([][]float32, end-start)
		for _, d := range resp.Data {
			if d.Index < 0 || d.Index >= len(vecs) {
				return nil, fmt.Errorf("embeddings: bad index %d", d.Index)
			}
			vecs[d.Index] = d.Embedding
		}
		out = append(out, vecs...)
	}
	return out, nil
}

func (o *OpenAI) post(ctx context.Context, path string, body, out any) error {
	buf, err := json.Marshal(body)
	if err != nil {
		return err
	}
	req, err := http.NewRequestWithContext(ctx, http.MethodPost, o.baseURL+path, bytes.NewReader(buf))
	if err != nil {
		return err
	}
	req.Header.Set("Content-Type", "application/json")
	if o.apiKey != "" {
		req.Header.Set("Authorization", "Bearer "+o.apiKey)
	}
	resp, err := o.http.Do(req)
	if err != nil {
		return fmt.Errorf("llm request: %w", err)
	}
	defer resp.Body.Close()
	data, err := io.ReadAll(io.LimitReader(resp.Body, 32<<20))
	if err != nil {
		return err
	}
	if resp.StatusCode >= 300 {
		return fmt.Errorf("llm %s: %s: %s", path, resp.Status, truncate(string(data), 300))
	}
	return json.Unmarshal(data, out)
}

func truncate(s string, n int) string {
	if len(s) > n {
		return s[:n] + "..."
	}
	return s
}
