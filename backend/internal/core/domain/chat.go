package domain

// Message roles used with LLMs and chat history.
const (
	MsgSystem    = "system"
	MsgUser      = "user"
	MsgAssistant = "assistant"
)

// Message is one turn of a conversation.
type Message struct {
	Role    string `json:"role"`
	Content string `json:"content"`
}

// Route says which tools the chatbot used to answer.
type Route string

const (
	RouteRAG  Route = "rag"
	RouteSQL  Route = "sql"
	RouteBoth Route = "both"
	RouteNone Route = "none"
)

// QueryResult is a tabular answer from the database.
type QueryResult struct {
	Columns   []string         `json:"columns"`
	Rows      []map[string]any `json:"rows"`
	Truncated bool             `json:"truncated"`
}

// SQLAnswer is the outcome of NL2SQL.
type SQLAnswer struct {
	Question string       `json:"question"`
	SQL      string       `json:"sql"`
	Result   *QueryResult `json:"result,omitempty"`
	Error    string       `json:"error,omitempty"`
}

// ChatRequest is a chatbot question.
type ChatRequest struct {
	SessionID string
	Message   string
	Actor     Actor
}

// ChatResponse is the chatbot answer with its evidence.
type ChatResponse struct {
	SessionID string        `json:"session_id"`
	Answer    string        `json:"answer"`
	Route     Route         `json:"route"`
	SQL       *SQLAnswer    `json:"sql,omitempty"`
	Sources   []ScoredChunk `json:"sources,omitempty"`
}
