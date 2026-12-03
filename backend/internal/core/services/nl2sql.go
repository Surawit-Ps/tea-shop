package services

import (
	"context"
	"encoding/json"
	"fmt"
	"regexp"
	"strings"
	"time"

	"shopbot/internal/core/domain"
	"shopbot/internal/core/ports"
)

const nl2sqlMaxAttempts = 2

type nl2sqlService struct {
	llm     ports.LLM
	sandbox ports.SQLSandbox
	now     func() time.Time
}

func NewNL2SQLService(llm ports.LLM, sandbox ports.SQLSandbox) ports.NL2SQLService {
	return &nl2sqlService{llm: llm, sandbox: sandbox, now: time.Now}
}

const nl2sqlPrompt = `You translate questions about an online shop into ONE SQLite SELECT query.

Rules:
- Output JSON only: {"sql": "<query>"}. If the question cannot be answered from the schema, output {"sql": "", "reason": "<why>"}.
- Only SELECT (a leading WITH is fine). Never modify data. One statement, no semicolons, no comments.
- Use only the tables and columns listed below. Do not use schema prefixes or sqlite_* tables.
- Money is in Thai Baht. Timestamps are UTC text 'YYYY-MM-DD HH:MM:SS+00:00'; use date()/datetime()/strftime() for date math, e.g. created_at >= datetime('now','-7 days'), date(created_at) = date('now').
- Revenue counts orders whose status is paid, shipped or completed unless the user says otherwise.
- Match product or category names with LIKE '%%...%%' (case-insensitive) because users type partial names, in Thai or English.
- Return readable columns (names, not only ids) and add LIMIT 50 for lists.
%s
Current UTC time: %s

Schema:
%s`

func (s *nl2sqlService) Ask(ctx context.Context, actor domain.Actor, question string, history []domain.Message) (*domain.SQLAnswer, error) {
	if !s.llm.Available() {
		return nil, domain.ErrLLMUnavailable
	}
	question = strings.TrimSpace(question)
	if question == "" {
		return nil, domain.Invalid("question is required")
	}
	scope := ""
	switch actor.Role {
	case domain.RoleCustomer:
		scope = "- The asker is a logged-in customer. The orders tables already contain ONLY this customer's orders; do not filter by customer_id.\n"
	case domain.RoleGuest:
		scope = "- The asker is an anonymous shopper: only the catalog is available.\n"
	case domain.RoleAdmin:
		scope = "- The asker is a shop manager with access to all business data.\n"
	}
	sys := fmt.Sprintf(nl2sqlPrompt, scope, s.now().UTC().Format("2006-01-02 15:04:05"), s.sandbox.Schema(actor))

	msgs := []domain.Message{{Role: domain.MsgSystem, Content: sys}}
	msgs = append(msgs, lastN(history, 6)...)
	msgs = append(msgs, domain.Message{Role: domain.MsgUser, Content: question})

	ans := &domain.SQLAnswer{Question: question}
	for attempt := 1; attempt <= nl2sqlMaxAttempts; attempt++ {
		raw, err := s.llm.Complete(ctx, msgs, ports.CompletionOptions{Temperature: 0, JSON: true, MaxTokens: 600})
		if err != nil {
			return nil, err
		}
		query, reason := parseSQLReply(raw)
		if query == "" {
			ans.Error = "cannot answer from database: " + reason
			return ans, nil
		}
		ans.SQL = query
		res, err := s.sandbox.Execute(ctx, actor, query)
		if err == nil {
			ans.Result, ans.Error = res, ""
			return ans, nil
		}
		ans.Error = err.Error()
		// Self-correction: show the model its query and the error, then retry.
		msgs = append(msgs,
			domain.Message{Role: domain.MsgAssistant, Content: raw},
			domain.Message{Role: domain.MsgUser, Content: "That query failed: " + err.Error() + "\nReturn a corrected query as JSON."},
		)
	}
	return ans, nil
}

var fenceRe = regexp.MustCompile("(?s)```(?:sql|json)?\\s*(.*?)```")

func parseSQLReply(raw string) (query, reason string) {
	raw = strings.TrimSpace(raw)
	if m := fenceRe.FindStringSubmatch(raw); m != nil {
		raw = strings.TrimSpace(m[1])
	}
	var out struct {
		SQL    string `json:"sql"`
		Reason string `json:"reason"`
	}
	if err := json.Unmarshal([]byte(raw), &out); err == nil {
		return strings.TrimSpace(out.SQL), out.Reason
	}
	if l := strings.ToLower(raw); strings.HasPrefix(l, "select") || strings.HasPrefix(l, "with") {
		return raw, ""
	}
	return "", "model did not return SQL"
}

func lastN(msgs []domain.Message, n int) []domain.Message {
	if len(msgs) > n {
		return msgs[len(msgs)-n:]
	}
	return msgs
}
