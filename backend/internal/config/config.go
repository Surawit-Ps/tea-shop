package config

import (
	"os"
	"strconv"
)

type Config struct {
	Port     string
	DBPath   string
	AdminKey string
	ShopName string
	Seed     bool
	// UploadDir stores product images uploaded by admins (served at /uploads).
	UploadDir string

	// LLM (OpenAI-compatible). Enabled when LLM_API_KEY or LLM_BASE_URL is set.
	LLMBaseURL     string
	LLMAPIKey      string
	LLMModel       string
	EmbeddingModel string
	// EmbeddingProvider: "openai" (same API as the LLM) or "local" (offline hashing).
	EmbeddingProvider string
	LLMEnabled        bool
}

func Load() Config {
	c := Config{
		Port:           env("PORT", "8080"),
		DBPath:         env("DB_PATH", "shop.db"),
		AdminKey:       env("ADMIN_API_KEY", "admin-secret"),
		ShopName:       env("SHOP_NAME", "ร้านชาใบเตย (Baitoey Tea House)"),
		Seed:           envBool("SEED", true),
		UploadDir:      env("UPLOAD_DIR", "uploads"),
		LLMBaseURL:     env("LLM_BASE_URL", "https://api.openai.com/v1"),
		LLMAPIKey:      os.Getenv("LLM_API_KEY"),
		LLMModel:       env("LLM_MODEL", "gpt-4o-mini"),
		EmbeddingModel: env("EMBEDDING_MODEL", "text-embedding-3-small"),
	}
	c.LLMEnabled = c.LLMAPIKey != "" || os.Getenv("LLM_BASE_URL") != ""
	def := "local"
	if c.LLMEnabled {
		def = "openai"
	}
	c.EmbeddingProvider = env("EMBEDDING_PROVIDER", def)
	return c
}

func env(k, def string) string {
	if v := os.Getenv(k); v != "" {
		return v
	}
	return def
}

func envBool(k string, def bool) bool {
	if v, err := strconv.ParseBool(os.Getenv(k)); err == nil {
		return v
	}
	return def
}
