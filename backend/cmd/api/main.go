package main

import (
	"context"
	"log"
	"net/http"
	"time"

	"cahaya-sayur-backend/internal/config"
	"cahaya-sayur-backend/internal/database"
	"cahaya-sayur-backend/internal/doku"
	"cahaya-sayur-backend/internal/handler"
	"cahaya-sayur-backend/internal/middleware"
	"cahaya-sayur-backend/internal/model"
	"cahaya-sayur-backend/internal/repository"
	"cahaya-sayur-backend/internal/scheduler"
	"cahaya-sayur-backend/internal/service"

	"github.com/getsentry/sentry-go"
	sentrygin "github.com/getsentry/sentry-go/gin"
	"github.com/gin-gonic/gin"
)

func main() {
	// 1. Muat konfigurasi
	cfg := config.LoadConfig()

	// 2. Hubungkan ke PostgreSQL & auto-migrate & auto-seed
	db, err := database.InitDB(cfg)
	if err != nil {
		log.Fatalf("Fatal: %v", err)
	}

	// 3. Inisialisasi Repositories
	userRepo := repository.NewUserRepository(db)
	productRepo := repository.NewProductRepository(db)
	orderRepo := repository.NewOrderRepository(db)
	promoRepo := repository.NewPromoRepository(db)
	partnerRepo := repository.NewPartnerRepository(db)
	settingRepo := repository.NewSettingRepository(db)
	categoryRepo := repository.NewCategoryRepository(db)
	auditRepo := repository.NewAuditRepository(db)

	// 4. Inisialisasi Services
	waService := service.NewWAService(cfg.WAGatewayURL, cfg.WAGatewayToken)
	authService := service.NewAuthService(userRepo, cfg, service.NewSMTPMailer(cfg))
	var stockAlertService *service.StockAlertService
	if cfg.WAGatewayURL != "" { // tanpa gateway tidak ada yang bisa dikabari, jadi fitur dimatikan
		stockAlertService = service.NewStockAlertService(repository.NewStockAlertRepository(db), productRepo, waService, cfg.AppBaseURL)
	}
	productService := service.NewProductService(productRepo, categoryRepo, stockAlertService)
	promoService := service.NewPromoService(promoRepo)
	var statusNotifier *service.StatusNotifier
	if cfg.WAGatewayURL != "" { // tanpa gateway, pembeli tidak dikabari (tidak ada pengiriman simulasi)
		statusNotifier = service.NewStatusNotifier(waService, cfg.AppBaseURL)
	}
	orderService := service.NewOrderService(orderRepo, productRepo, promoService, statusNotifier, settingRepo)
	var subscriptionService *service.SubscriptionService
	if cfg.WAGatewayURL != "" { // pengingat langganan hanya lewat WA
		subscriptionService = service.NewSubscriptionService(repository.NewSubscriptionRepository(db), orderRepo, waService, cfg.AppBaseURL)
		scheduler.RunDaily("Pengingat langganan", 17, subscriptionService.RemindDue) // sehari sebelum hari antar
	}
	subscriptionHandler := handler.NewSubscriptionHandler(subscriptionService)
	partnerService := service.NewPartnerService(partnerRepo)
	settingService := service.NewSettingService(settingRepo)
	reportService := service.NewReportService(db)
	paymentService := service.NewPaymentService(orderRepo, doku.New(cfg.DokuClientID, cfg.DokuSecretKey, cfg.DokuBaseURL), cfg.AppBaseURL)

	// Inisialisasi & Jalankan Midnight Scheduler (Jam 12 Malam Tutup Buku)
	midnightScheduler := scheduler.NewMidnightScheduler(reportService, waService, cfg.OwnerWANumber)
	midnightScheduler.Start()

	// 5. Inisialisasi Handlers
	authHandler := handler.NewAuthHandler(authService, cfg)
	productHandler := handler.NewProductHandler(productService)
	orderHandler := handler.NewOrderHandler(orderService)
	promoHandler := handler.NewPromoHandler(promoService)
	partnerHandler := handler.NewPartnerHandler(partnerService)
	settingHandler := handler.NewSettingHandler(settingService)
	categoryHandler := handler.NewCategoryHandler(categoryRepo)
	reportHandler := handler.NewReportHandler(reportService, waService, cfg.OwnerWANumber)
	auditHandler := handler.NewAuditHandler(auditRepo)
	paymentHandler := handler.NewPaymentHandler(paymentService)

	// 6. Router Setup
	r := gin.New()
	if cfg.SentryDSN != "" {
		// Tanpa SendDefaultPII: cookie dan header Authorization tidak ikut terkirim ke Sentry.
		if err := sentry.Init(sentry.ClientOptions{Dsn: cfg.SentryDSN, Environment: cfg.AppEnv}); err != nil {
			log.Printf("[Sentry] gagal inisialisasi: %v", err)
		} else {
			defer sentry.Flush(2 * time.Second)
			r.Use(sentrygin.New(sentrygin.Options{Repanic: true}))
		}
	}
	r.Use(gin.Recovery(), middleware.RequestLogger(), middleware.SecurityHeaders(cfg))
	if err := r.SetTrustedProxies(cfg.TrustedProxies); err != nil {
		log.Fatalf("TRUSTED_PROXIES tidak valid: %v", err)
	}

	// Global Middleware
	r.Use(middleware.CORSMiddleware(cfg))
	r.Use(middleware.MaxBody(1 << 20)) // 1 MB

	// Health Check
	r.GET("/health", func(c *gin.Context) {
		c.JSON(http.StatusOK, gin.H{
			"status":  "healthy",
			"service": "Cahaya Sayur Backend API (Go)",
		})
	})

	// Readiness: 200 hanya bila database terjangkau (untuk load balancer/orkestrator; /health = liveness).
	r.GET("/ready", func(c *gin.Context) {
		sqlDB, err := db.DB()
		if err == nil {
			ctx, cancel := context.WithTimeout(c.Request.Context(), 2*time.Second)
			defer cancel()
			err = sqlDB.PingContext(ctx)
		}
		if err != nil {
			c.JSON(http.StatusServiceUnavailable, gin.H{"status": "database tidak siap"})
			return
		}
		c.JSON(http.StatusOK, gin.H{"status": "ready"})
	})

	apiV1 := r.Group("/api/v1")
	{
		// === AUTH ===
		authLimit := middleware.RateLimit(10, time.Minute) // per IP
		apiV1.POST("/auth/login", authLimit, authHandler.Login)
		apiV1.POST("/auth/register", authLimit, authHandler.Register)
		apiV1.POST("/auth/forgot-password", authLimit, authHandler.ForgotPassword)
		apiV1.POST("/auth/reset-password", authLimit, authHandler.ResetPassword)
		apiV1.POST("/auth/logout", authHandler.Logout)
		apiV1.GET("/auth/session", authHandler.Session)

		// === PRODUK (PUBLIC) ===
		apiV1.GET("/products", productHandler.GetAllProducts)
		apiV1.GET("/products/:slug", productHandler.GetProductBySlugOrID)
		stockAlertHandler := handler.NewStockAlertHandler(stockAlertService)
		apiV1.GET("/stock-alerts", stockAlertHandler.Enabled)
		apiV1.POST("/products/:slug/stock-alert", middleware.RateLimit(10, 10*time.Minute), stockAlertHandler.Subscribe) // per IP, cegah spam nomor

		// === KATEGORI (PUBLIC) ===
		apiV1.GET("/categories", categoryHandler.GetAllCategories)

		// === ORDERS (PUBLIC) ===
		orderWriteLimit := middleware.RateLimit(20, 10*time.Minute) // per IP
		trackLimit := middleware.RateLimit(30, time.Minute)         // cegah tebak ID + nomor WA
		optionalAuth := middleware.OptionalAuth(cfg, authService.SessionValid)
		apiV1.POST("/orders", orderWriteLimit, optionalAuth, orderHandler.CreateOrder)
		apiV1.GET("/orders/:id", trackLimit, orderHandler.GetOrderByID)
		apiV1.POST("/orders/:id/pay", trackLimit, paymentHandler.Pay)
		apiV1.GET("/payments/methods", paymentHandler.Methods)
		apiV1.POST("/payments/doku/notify", paymentHandler.Notify)
		apiV1.POST("/orders/hajatan", orderWriteLimit, optionalAuth, orderHandler.CreateHajatanOrder)
		apiV1.GET("/account/orders", middleware.AuthMiddleware(cfg, authService.SessionValid), orderHandler.GetMyOrders)
		account := apiV1.Group("/account/subscriptions", middleware.AuthMiddleware(cfg, authService.SessionValid))
		{
			account.GET("", subscriptionHandler.List)
			account.POST("", middleware.RateLimit(20, 10*time.Minute), subscriptionHandler.Create)
			account.PATCH("/:id", subscriptionHandler.SetActive)
			account.DELETE("/:id", subscriptionHandler.Delete)
		}
		apiV1.GET("/orders/hajatan/:id", trackLimit, orderHandler.GetHajatanOrderByID)

		// === PROMOS (PUBLIC) ===
		apiV1.GET("/promos", promoHandler.GetAllPromos)
		apiV1.POST("/promos/validate", middleware.RateLimit(30, time.Minute), promoHandler.ValidatePromo) // cegah menebak kode

		// === MITRA / PARTNERS (PUBLIC) ===
		apiV1.GET("/partners", partnerHandler.GetAllPartners)

		// === STATUS TOKO (PUBLIC) ===
		apiV1.GET("/settings/store", settingHandler.GetStoreSettings)

		// ==========================================
		// === ADMIN ROUTES (PROTECTED DENGAN JWT & HAK AKSES ROLE ADMIN) ===
		// ==========================================
		admin := apiV1.Group("/admin")
		admin.Use(
			middleware.AuthMiddleware(cfg, authService.SessionValid),
			middleware.RequireRole("admin"),
			middleware.AuditLog(func(e model.AuditLog) { // catatan gagal tersimpan tidak boleh menggagalkan aksi admin
				if err := auditRepo.Create(&e); err != nil {
					log.Printf("[Audit] gagal menyimpan catatan %q: %v", e.Action, err)
				}
			}),
		)
		{
			// Produk Management
			admin.POST("/products", productHandler.CreateProduct)
			admin.PUT("/products/:id", productHandler.UpdateProduct)
			admin.DELETE("/products/:id", productHandler.DeleteProduct)

			// Order Management
			admin.GET("/orders", orderHandler.GetAllOrders)
			admin.GET("/orders/stamp", orderHandler.GetOrdersStamp)
			admin.PATCH("/orders/:id/status", orderHandler.UpdateOrderStatus)
			admin.DELETE("/orders/:id", orderHandler.DeleteOrder)

			// Hajatan Management
			admin.GET("/orders/hajatan", orderHandler.GetAllHajatanOrders)
			admin.PATCH("/orders/hajatan/:id/status", orderHandler.UpdateHajatanOrderStatus)
			admin.DELETE("/orders/hajatan/:id", orderHandler.DeleteHajatanOrder)

			// Promo Management
			admin.POST("/promos", promoHandler.CreatePromo)
			admin.PUT("/promos/:id", promoHandler.UpdatePromo)
			admin.PATCH("/promos/:id/toggle", promoHandler.ToggleActive)
			admin.DELETE("/promos/:id", promoHandler.DeletePromo)

			// Partner Management
			admin.POST("/partners", partnerHandler.CreatePartner)
			admin.PUT("/partners/:id", partnerHandler.UpdatePartner)
			admin.DELETE("/partners/:id", partnerHandler.DeletePartner)

			// Toko Settings
			admin.PUT("/settings/store", settingHandler.UpdateStoreSettings)

			// Laporan Harian & WhatsApp Tutup Buku (Otomatis & Manual)
			admin.GET("/reports/daily-summary", reportHandler.GetDailySummary)
			admin.POST("/reports/send-wa", reportHandler.SendReportWA)

			// Catatan audit aksi admin
			admin.GET("/audit-logs", auditHandler.List)
		}
	}

	// 7. Jalankan Server
	port := cfg.Port
	log.Printf("[Cahaya Sayur Backend] Server berjalan di http://localhost:%s", port)
	if err := r.Run(":" + port); err != nil {
		log.Fatalf("Server gagal berjalan: %v", err)
	}
}
