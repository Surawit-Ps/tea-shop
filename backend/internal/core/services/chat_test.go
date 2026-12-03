package services_test

import (
	"context"
	"path/filepath"
	"regexp"
	"strings"
	"testing"

	"shopbot/internal/adapters/secondary/llm"
	"shopbot/internal/adapters/secondary/sqlite"
	"shopbot/internal/core/domain"
	"shopbot/internal/core/ports"
	"shopbot/internal/core/services"
)

// fakeLLM answers router, NL2SQL and final-answer prompts with canned replies.
// When sql is "HINTS", it behaves like a model that follows the RAG product hints:
// it selects exactly the product ids listed in the NL2SQL prompt.
type fakeLLM struct {
	route, sql string
	search     string // router search_query (default "ค่าส่ง")
	lastPrompt string // final answer prompt
	sqlPrompt  string // NL2SQL system prompt
}

var hintIDs = regexp.MustCompile(`id (\d+) \(`)

func (f *fakeLLM) Available() bool { return true }
func (f *fakeLLM) Complete(_ context.Context, msgs []domain.Message, _ ports.CompletionOptions) (string, error) {
	sys := msgs[0].Content
	switch {
	case strings.Contains(sys, "You route questions"):
		search := f.search
		if search == "" {
			search = "ค่าส่ง"
		}
		return `{"route":"` + f.route + `","search_query":"` + search + `","sql_question":"q"}`, nil
	case strings.Contains(sys, "SQLite SELECT"):
		f.sqlPrompt = sys
		if f.sql == "HINTS" {
			var ids []string
			for _, m := range hintIDs.FindAllStringSubmatch(sys, -1) {
				ids = append(ids, m[1])
			}
			return `{"sql":"SELECT id, name, stock FROM products WHERE id IN (` + strings.Join(ids, ",") + `) ORDER BY id"}`, nil
		}
		return `{"sql":"` + f.sql + `"}`, nil
	default:
		f.lastPrompt = msgs[len(msgs)-1].Content
		return "ok", nil
	}
}

func setup(t *testing.T, f *fakeLLM) (ports.ChatService, ports.KnowledgeService, *sqlite.DB) {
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
	return services.NewChatService(f, k, n, sqlite.NewChatRepo(db), "test shop"), k, db
}

// RAG finds products by description ("ไม่มีคาเฟอีน" is not in any product name) and
// hands them to NL2SQL, which then returns their live stock.
func TestChatPassesRAGProductHintsToNL2SQL(t *testing.T) {
	f := &fakeLLM{route: "both", search: "ชาไม่มีคาเฟอีน", sql: "HINTS"}
	chat, k, db := setup(t, f)
	ctx := context.Background()
	products, _, err := sqlite.NewProductRepo(db).List(ctx, domain.ProductFilter{Limit: 100})
	if err != nil {
		t.Fatal(err)
	}
	stock := map[string]int{}
	for i := range products {
		stock[products[i].Name] = products[i].Stock
		if err := k.IndexProduct(ctx, &products[i]); err != nil {
			t.Fatal(err)
		}
	}

	resp, err := chat.Chat(ctx, domain.ChatRequest{Message: "มีชาไม่มีคาเฟอีนไหม เหลือกี่ชิ้น", Actor: domain.Actor{Role: domain.RoleGuest}})
	if err != nil {
		t.Fatal(err)
	}
	if !strings.Contains(f.sqlPrompt, "Semantic search over product descriptions") {
		t.Fatalf("NL2SQL prompt has no product hints:\n%s", f.sqlPrompt)
	}
	if resp.SQL == nil || resp.SQL.Result == nil || len(resp.SQL.Result.Rows) == 0 {
		t.Fatalf("no rows from hinted query: %+v", resp.SQL)
	}
	t.Logf("hinted products: %v", resp.SQL.Result.Rows)
	found := false
	for _, row := range resp.SQL.Result.Rows {
		name := row["name"].(string)
		if got := int(row["stock"].(int64)); got != stock[name] {
			t.Errorf("%s: stock %d, want %d", name, got, stock[name])
		}
		if strings.Contains(name, "คาโมมายล์") {
			found = true
		}
	}
	if !found {
		t.Fatalf("chamomile (caffeine-free) not among hinted products: %v", resp.SQL.Result.Rows)
	}
}

// Hints are only passed when both tools run: a pure SQL question gets none.
func TestChatNoHintsForSQLOnlyRoute(t *testing.T) {
	f := &fakeLLM{route: "sql", sql: "SELECT COUNT(*) AS n FROM products"}
	chat, _, _ := setup(t, f)
	if _, err := chat.Chat(context.Background(), domain.ChatRequest{Message: "มีสินค้ากี่รายการ", Actor: domain.Actor{Role: domain.RoleGuest}}); err != nil {
		t.Fatal(err)
	}
	if strings.Contains(f.sqlPrompt, "Semantic search over product descriptions") {
		t.Fatal("sql-only route should not add RAG hints")
	}
}

func TestChatBothRoutes(t *testing.T) {
	f := &fakeLLM{route: "both", sql: "SELECT name, stock FROM products WHERE stock = 0"}
	chat, k, _ := setup(t, f)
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
