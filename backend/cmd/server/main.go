package main

import (
	"context"
	"log/slog"
	"os"
	"os/signal"
	"syscall"

	httpadapter "shopbot/internal/adapters/primary/http"
	"shopbot/internal/adapters/secondary/llm"
	"shopbot/internal/adapters/secondary/sqlite"
	"shopbot/internal/adapters/secondary/storage"
	"shopbot/internal/config"
	"shopbot/internal/core/domain"
	"shopbot/internal/core/ports"
	"shopbot/internal/core/services"
)

func main() {
	if err := run(); err != nil {
		slog.Error("fatal", "err", err)
		os.Exit(1)
	}
}

// run is the composition root: it wires secondary adapters into the core services
// and the core services into the primary (HTTP) adapter.
func run() error {
	cfg := config.Load()
	ctx := context.Background()

	db, err := sqlite.Open(cfg.DBPath)
	if err != nil {
		return err
	}
	defer db.Close()

	// --- secondary adapters ---
	var model ports.LLM = llm.Disabled{}
	var embedder ports.Embedder = llm.NewHashEmbedder()
	if cfg.LLMEnabled {
		oa := llm.NewOpenAI(cfg.LLMBaseURL, cfg.LLMAPIKey, cfg.LLMModel, cfg.EmbeddingModel)
		model = oa
		if cfg.EmbeddingProvider == "openai" {
			embedder = oa.Embedder()
		}
	}
	slog.Info("ai config", "llm_enabled", cfg.LLMEnabled, "llm_model", cfg.LLMModel, "embedder", embedder.Model())
	if cfg.AdminKey == "admin-secret" {
		slog.Warn("ADMIN_API_KEY is the default value; set it before deploying")
	}

	categories := sqlite.NewCategoryRepo(db)
	products := sqlite.NewProductRepo(db)
	customers := sqlite.NewCustomerRepo(db)
	tokens := sqlite.NewTokenRepo(db)
	orders := sqlite.NewOrderRepo(db)
	documents := sqlite.NewDocumentRepo(db)
	chats := sqlite.NewChatRepo(db)
	sandbox, err := sqlite.NewSQLSandbox(db)
	if err != nil {
		return err
	}
	images, err := storage.NewLocal(cfg.UploadDir, "/uploads")
	if err != nil {
		return err
	}

	// --- core ---
	knowledge := services.NewKnowledgeService(documents, embedder)
	nl2sql := services.NewNL2SQLService(model, sandbox)
	svc := httpadapter.Services{
		Auth:      services.NewAuthService(customers, tokens),
		Catalog:   services.NewCatalogService(categories, products, knowledge, images),
		Orders:    services.NewOrderService(orders, customers),
		Knowledge: knowledge,
		NL2SQL:    nl2sql,
		Chat:      services.NewChatService(model, knowledge, nl2sql, chats, cfg.ShopName),
	}

	if err := bootstrap(ctx, cfg, db, products, documents, knowledge, embedder); err != nil {
		return err
	}

	// --- primary adapter ---
	srv := httpadapter.NewServer(svc, httpadapter.Options{AdminKey: cfg.AdminKey, UploadDir: cfg.UploadDir})
	go func() {
		stop := make(chan os.Signal, 1)
		signal.Notify(stop, os.Interrupt, syscall.SIGTERM)
		<-stop
		_ = srv.Shutdown()
	}()
	return srv.Listen(":" + cfg.Port)
}

// bootstrap seeds demo data and makes sure the vector index matches the current embedder.
func bootstrap(ctx context.Context, cfg config.Config, db *sqlite.DB, products ports.ProductRepository,
	documents ports.DocumentRepository, knowledge ports.KnowledgeService, embedder ports.Embedder) error {
	if cfg.Seed {
		seeded, err := sqlite.SeedDemoData(ctx, db)
		if err != nil {
			return err
		}
		if seeded {
			slog.Info("seeded demo shop data (customers use password: password123)")
			for _, d := range seedDocuments {
				d := d
				if err := knowledge.AddDocument(ctx, &d); err != nil {
					return err
				}
			}
			list, _, err := products.List(ctx, domain.ProductFilter{Limit: 1000})
			if err != nil {
				return err
			}
			for i := range list {
				if err := knowledge.IndexProduct(ctx, &list[i]); err != nil {
					return err
				}
			}
			return nil
		}
	}
	docs, err := documents.All(ctx)
	if err != nil {
		return err
	}
	n, err := documents.CountChunks(ctx, embedder.Model())
	if err != nil {
		return err
	}
	if len(docs) > 0 && n == 0 {
		slog.Info("embedding model changed; reindexing knowledge base", "model", embedder.Model())
		if _, err := knowledge.Reindex(ctx); err != nil {
			return err
		}
	}
	return nil
}
