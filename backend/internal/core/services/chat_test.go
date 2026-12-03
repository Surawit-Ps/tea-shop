package services_test

import (
	"context"
	"path/filepath"
	"strings"
	"testing"

	"shopbot/internal/adapters/secondary/llm"
	"shopbot/internal/adapters/secondary/sqlite"
	"shopbot/internal/core/domain"
	"shopbot/internal/core/ports"
	"shopbot/internal/core/services"
)

// fakeLLM answers router, NL2SQL and final-answer prompts with canned replies.
type fakeLLM struct {
	route, sql string
	lastPrompt string
}

func (f *fakeLLM) Available() bool { return true }
func (f *fakeLLM) Complete(_ context.Context, msgs []domain.Message, _ ports.CompletionOptions) (string, error) {
	sys := msgs[0].Content
	switch {
	case strings.Contains(sys, "You route questions"):
		return `{"route":"` + f.route + `","search_query":"ค่าส่ง","sql_question":"q"}`, nil
	case strings.Contains(sys, "SQLite SELECT"):
		return `{"sql":"` + f.sql + `"}`, nil
	default:
		f.lastPrompt = msgs[len(msgs)-1].Content
		return "ok", nil
	}
}

func setup(t *testing.T, f *fakeLLM) (ports.ChatService, ports.KnowledgeService) {
	t.Helper()
	db, err := sqlite.Open(filepath.Join(t.TempDir(), "t.db"))
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { db.Close() })
	if _, err := sqlite.SeedDemoData(context.Background(), db); err != nil {
		t.Fatal(err)
	}
	k := services.NewKnowledgeService(sqlite.NewDocumentRepo(db), llm.NewHashEmbedder())
	sb, err := sqlite.NewSQLSandbox(db)
	if err != nil {
		t.Fatal(err)
	}
	n := services.NewNL2SQLService(f, sb)
	return services.NewChatService(f, k, n, sqlite.NewChatRepo(db), "test shop"), k
}

func TestChatBothRoutes(t *testing.T) {
	f := &fakeLLM{route: "both", sql: "SELECT name, stock FROM products WHERE stock = 0"}
	chat, k := setup(t, f)
	ctx := context.Background()
	for _, d := range []domain.Document{
		{Title: "Shipping", Content: "ค่าส่ง 50 บาท ส่งฟรีเมื่อซื้อครบ 800 บาท", Audience: domain.AudiencePublic},
		{Title: "Secret", Content: "ค่าส่ง ต้นทุนจริงกับขนส่ง 32 บาท", Audience: domain.AudienceInternal},
	} {
		d := d
		if err := k.AddDocument(ctx, &d); err != nil {
			t.Fatal(err)
		}
	}
	resp, err := chat.Chat(ctx, domain.ChatRequest{Message: "ค่าส่งเท่าไร และอะไรหมด", Actor: domain.Actor{Role: domain.RoleGuest}})
	if err != nil {
		t.Fatal(err)
	}
	if resp.SQL == nil || resp.SQL.Result == nil || len(resp.SQL.Result.Rows) != 1 {
		t.Fatalf("expected one out-of-stock product, got %+v", resp.SQL)
	}
	if !strings.Contains(f.lastPrompt, "800 บาท") || !strings.Contains(f.lastPrompt, "ขนมเปี๊ยะ") {
		t.Fatalf("answer prompt is missing RAG or SQL context:\n%s", f.lastPrompt)
	}
	if strings.Contains(f.lastPrompt, "32 บาท") {
		t.Fatal("guest received an internal document")
	}
	// Session ownership: another actor cannot continue this conversation.
	_, err = chat.Chat(ctx, domain.ChatRequest{SessionID: resp.SessionID, Message: "hi", Actor: domain.Actor{Role: domain.RoleCustomer, CustomerID: 1}})
	if err != domain.ErrForbidden {
		t.Fatalf("want ErrForbidden, got %v", err)
	}
}

func TestChunkText(t *testing.T) {
	text := strings.Repeat("ชาอู่หลงหอมมาก ", 200)
	chunks := services.ChunkText(text, 600, 120)
	if len(chunks) < 4 {
		t.Fatalf("expected several chunks, got %d", len(chunks))
	}
	for _, c := range chunks {
		if n := len([]rune(c)); n > 600 {
			t.Fatalf("chunk too long: %d runes", n)
		}
	}
}
