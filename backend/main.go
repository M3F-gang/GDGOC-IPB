package main

import (
	"context"
	"database/sql"
	"embed"
	"errors"
	"log/slog"
	"net"
	"net/http"
	"os"
	"os/signal"
	"time"

	"github.com/gin-gonic/gin"
	_ "github.com/jackc/pgx/v5/stdlib"
	"github.com/pressly/goose/v3"

	"trustbridge/db"
)

//go:embed migrations/*.sql openapi.yaml
var files embed.FS

type api struct {
	pool   *sql.DB
	q      *db.Queries
	google *googleAuth
	ai     *analysisService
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
		url = os.Getenv("SUPABASE_DB_URL")
	}
	if url == "" {
		return errors.New("DATABASE_URL required")
	}
	pool, err := sql.Open("pgx", url)
	if err != nil {
		return err
	}
	defer pool.Close()
	pool.SetMaxOpenConns(16)
	pool.SetMaxIdleConns(4)
	pool.SetConnMaxLifetime(3 * time.Minute)
	goose.SetBaseFS(files)
	if err = goose.SetDialect("postgres"); err != nil {
		return err
	}
	if err = goose.UpContext(ctx, pool, "migrations"); err != nil {
		return err
	}
	a := api{pool: pool, q: db.New(pool), google: newGoogleAuth(os.Getenv("GOOGLE_CLIENT_ID"))}
	a.ai, err = configureAI(ctx)
	if err != nil {
		return err
	}
	workerCtx, stopWorker := context.WithCancel(ctx)
	finished := make(chan struct{})
	go a.reviewWorker(workerCtx)
	go a.reconcile(workerCtx)
	go func() { defer close(finished); a.runWorker(workerCtx) }()
	defer func() { stopWorker(); <-finished }()
	gin.SetMode(gin.ReleaseMode)
	srv := http.Server{Addr: "127.0.0.1:8080", Handler: a.handler(), ReadHeaderTimeout: 5 * time.Second, ReadTimeout: 15 * time.Second, IdleTimeout: 60 * time.Second, BaseContext: func(net.Listener) context.Context { return ctx }}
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

func (a api) handler() http.Handler {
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
		if a.pool.PingContext(c.Request.Context()) != nil {
			fail(c, 503, "Database offline")
			return
		}
		c.JSON(200, gin.H{"ok": true})
	})
	v.POST("/register", a.auth)
	v.POST("/login", a.auth)
	v.GET("/login/google", a.googleConfig)
	v.POST("/login/google", a.googleLogin)
	v.POST("/admin/login", a.auth)
	v.POST("/logout", a.logout)
	secure := v.Group("", a.session)
	secure.GET("/evidence/:evidence", a.readEvidence)
	secure.GET("/me", a.me)
	secure.DELETE("/me", a.deleteAccount)
	secure.GET("/me/wallet", a.getMyWallet)
	secure.POST("/me/wallet/challenge", a.walletChallenge)
	secure.PUT("/me/wallet", a.saveMyWallet)
	secure.PUT("/freelancer/profile", a.saveFreelancerProfile)
	secure.GET("/freelancers", a.listFreelancers)
	secure.GET("/admin/me", admin, func(c *gin.Context) { c.JSON(200, user(c)) })
	secure.GET("/admin/disputes", admin, a.listDisputes)
	secure.GET("/admin/disputes/:dispute", admin, a.getDispute)
	secure.POST("/admin/disputes/:dispute/claim", admin, a.claimDispute)
	secure.POST("/admin/disputes/:dispute/resolve", admin, a.resolveDispute)
	projects := secure.Group("/projects", a.requireCompleteProfile)
	projects.GET("", a.list)
	projects.POST("", customer, a.create)
	secure.GET("/workspace/projects", a.requireCompleteProfile, a.listWorkspaceProjects)
	secure.GET("/open-projects", a.requireCompleteProfile, freelancerOnly, a.listOpenProjects)
	secure.POST("/open-projects/:id/join", a.requireCompleteProfile, freelancerOnly, a.joinOpenProject)
	secure.GET("/applications", a.requireCompleteProfile, freelancerOnly, a.myApplications)
	secure.POST("/applications/:id/accept", a.requireCompleteProfile, freelancerOnly, a.acceptInvitation)
	project := projects.Group("/:id", a.member)
	project.GET("/detail", a.getWorkspaceProjectDetail)
	project.GET("/agreement-versions", a.agreementVersions)
	project.GET("/participants", a.projectParticipants)
	project.GET("/applications", customer, a.ownerOnly, a.projectApplications)
	project.POST("/applications/:freelancer/select", customer, a.ownerOnly, a.selectApplicant)
	project.PATCH("/agreement", customer, a.ownerOnly, a.updateAgreement)
	project.POST("/agreement-versions", customer, a.createAgreementVersion)
	project.POST("/agreement-versions/:agreement/accept", a.acceptAgreement)
	project.POST("/milestones", customer, a.ownerOnly, a.createMilestone)
	project.PATCH("/milestones/:milestoneId", customer, a.ownerOnly, a.updateMilestone)
	project.DELETE("/milestones/:milestoneId", customer, a.ownerOnly, a.deleteMilestone)
	project.PUT("/milestones/:milestoneId/assignee", customer, a.assignMilestone)
	project.GET("/repository", a.repositoryStatus)
	project.POST("/repository", freelancerOnly, a.connectRepository)
	project.POST("/repository/checkpoints/:checkpoint/retry", freelancerOnly, a.retryCheckpoint)
	project.PUT("/repository/ai-consent", a.repositoryConsent)
	project.POST("/repository/observe", customer, a.observeRepository)
	project.GET("/repository/observations", a.listRepositoryObservations)
	project.POST("/members", customer, a.ownerOnly, a.invite)
	project.DELETE("/members/:userId", customer, a.ownerOnly, a.removeMember)
	project.POST("/milestones/:milestoneId/fund", customer, a.fundMilestone)
	project.GET("/milestones/:milestoneId/history", a.milestoneHistory)
	project.POST("/milestones/:milestoneId/proof", freelancerOnly, a.submitMilestoneProof)
	project.POST("/milestones/:milestoneId/proof/upload", freelancerOnly, a.uploadMilestoneProof)
	project.POST("/milestones/:milestoneId/approve", customer, a.approveMilestone)
	project.GET("/milestones/:milestoneId/escrow", a.escrowInfo)
	project.GET("/milestones/:milestoneId/transactions", a.escrowInfo)
	project.POST("/milestones/:milestoneId/escrow", customer, a.prepareEscrow)
	secure.POST("/admin/disputes/:dispute/crypto/verify", admin, a.verifyMilestoneTx)
	secure.POST("/admin/disputes/:dispute/crypto/prepare", admin, a.prepareDecision)
	project.POST("/milestones/:milestoneId/crypto/verify", customer, a.verifyMilestoneTx)
	project.POST("/milestones/:milestoneId/revision", customer, a.requestMilestoneRevision)
	project.POST("/milestones/:milestoneId/dispute", customer, a.disputeMilestone)
	project.POST("/offers", freelancerOnly, a.createOfferItem)
	project.GET("/offers/history", a.offerHistory)
	project.DELETE("/offers/:offerId", freelancerOnly, a.deleteOfferItem)
	project.PATCH("/offers/:offerId/select", customer, a.ownerOnly, a.toggleOfferSelection)
	project.POST("/offers/approve", customer, a.ownerOnly, a.approveOffer)
	project.POST("/offers/reject", customer, a.ownerOnly, a.rejectOffer)
	project.GET("/pdf", a.pdf)
	project.GET("/messages", a.listMessages)
	project.GET("/chat/realtime", a.chatRealtimeInfo)
	project.POST("/messages", a.postMessage)
	project.GET("/agreements/active", a.activeAgreement)
	project.PUT("/ai-consent", a.consent)
	project.GET("/milestones/:milestoneId/evidence-reports", a.reports)
	project.POST("/milestones/:milestoneId/evidence-analysis", a.retryReview)
	project.GET("/ai-runs/:run", a.reviewProgress)
	project.GET("/ai-runs/:run/events", a.reviewProgress)
	secure.GET("/admin/disputes/:dispute/summary", admin, a.reports)
	secure.POST("/admin/disputes/:dispute/summary/retry", admin, a.retryReview)
	secure.GET("/admin/ai/metrics", admin, a.auditAPI)
	secure.GET("/admin/ai/runs", admin, a.auditAPI)
	secure.GET("/admin/ai/runs/:run", admin, a.auditAPI)
	secure.GET("/admin/ai/runs/:run/steps", admin, a.auditAPI)
	project.POST("/analyses", a.enqueue)
	project.GET("/analyses", a.analyses)
	project.GET("/analyses/:job", a.analysis)
	project.GET("/analyses/:job/events", a.events)
	return http.NewCrossOriginProtection().Handler(r)
}
