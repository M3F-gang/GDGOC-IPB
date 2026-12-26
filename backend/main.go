package main

import (
	"context"
	"embed"
	"errors"
	"github.com/gin-gonic/gin"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
	"github.com/jackc/pgx/v5/stdlib"
	"github.com/pressly/goose/v3"
	"github.com/riverqueue/river"
	"github.com/riverqueue/river/riverdriver/riverpgxv5"
	"github.com/riverqueue/river/rivermigrate"
	"log/slog"
	"net"
	"net/http"
	"os"
	"os/signal"
	"time"
	"trustbridge/db"
)

//go:embed migrations/*.sql openapi.yaml
var files embed.FS

type api struct {
	pool *pgxpool.Pool
	q    *db.Queries
	jobs *river.Client[pgx.Tx]
}

func main() {
	slog.SetDefault(slog.New(slog.NewJSONHandler(os.Stdout, nil)))
	if err := run(); err != nil {
		slog.Error("startup", "error", err)
		os.Exit(1)
	}
}
func run() error {
	ctx, cancel := signal.NotifyContext(context.Background(), os.Interrupt)
	defer cancel()
	url := os.Getenv("DATABASE_URL")
	if url == "" {
		return errors.New("DATABASE_URL required")
	}
	pool, err := pgxpool.New(ctx, url)
	if err != nil {
		return err
	}
	defer pool.Close()
	sqlDB := stdlib.OpenDBFromPool(pool)
	defer sqlDB.Close()
	goose.SetBaseFS(files)
	if err = goose.SetDialect("postgres"); err != nil {
		return err
	}
	if err = goose.UpContext(ctx, sqlDB, "migrations"); err != nil {
		return err
	}
	driver := riverpgxv5.New(pool)
	migrator, err := rivermigrate.New(driver, nil)
	if err != nil {
		return err
	}
	if _, err = migrator.Migrate(ctx, rivermigrate.DirectionUp, nil); err != nil {
		return err
	}
	q := db.New(pool)
	workers := river.NewWorkers()
	river.AddWorker(workers, &worker{q: q, pool: pool})
	jobs, err := river.NewClient(driver, &river.Config{Workers: workers, Logger: slog.Default(), Queues: map[string]river.QueueConfig{river.QueueDefault: {MaxWorkers: 4}}})
	if err != nil {
		return err
	}
	if err = jobs.Start(ctx); err != nil {
		return err
	}
	defer jobs.Stop(context.Background())
	a := api{pool, q, jobs}
	gin.SetMode(gin.ReleaseMode)
	r := gin.New()
	r.Use(func(c *gin.Context) {
		start := time.Now()
		c.Next()
		slog.Info("http", "method", c.Request.Method, "route", c.FullPath(), "status", c.Writer.Status(), "ms", time.Since(start).Milliseconds())
	}, gin.CustomRecovery(func(c *gin.Context, _ any) { fail(c, 500, "Kesalahan server.") }))
	spec, _ := files.ReadFile("openapi.yaml")
	r.GET("/openapi.yaml", func(c *gin.Context) { c.Data(200, "application/yaml", spec) })
	v := r.Group("/api")
	v.GET("/health", func(c *gin.Context) {
		if pool.Ping(c.Request.Context()) != nil {
			fail(c, 503, "Database offline")
			return
		}
		c.JSON(200, gin.H{"ok": true})
	})
	v.POST("/register", a.auth)
	v.POST("/login", a.auth)
	v.POST("/logout", a.logout)
	secure := v.Group("", a.session)
	secure.GET("/me", func(c *gin.Context) { c.JSON(200, user(c)) })
	secure.GET("/projects", a.list)
	secure.POST("/projects", customer, a.create)
	project := secure.Group("/projects/:id", a.member)
	project.POST("/members", customer, a.invite)
	project.GET("/pdf", a.pdf)
	project.POST("/analyses", a.enqueue)
	project.GET("/analyses/:job/events", a.events)
	srv := http.Server{Addr: "127.0.0.1:8080", Handler: http.NewCrossOriginProtection().Handler(r), ReadHeaderTimeout: 5 * time.Second, ReadTimeout: 15 * time.Second, IdleTimeout: 60 * time.Second, BaseContext: func(net.Listener) context.Context { return ctx }}
	done := make(chan error, 1)
	go func() { done <- srv.ListenAndServe() }()
	slog.Info("listening", "addr", srv.Addr)
	select {
	case err := <-done:
		return err
	case <-ctx.Done():
		shutdown, stop := context.WithTimeout(context.Background(), 5*time.Second)
		defer stop()
		return srv.Shutdown(shutdown)
	}
}
