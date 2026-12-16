package main

import (
	"context"
	"errors"
	"log"
	"net/http"
	"os"
	"os/signal"
	"syscall"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/jackc/pgx/v5/pgxpool"

	apihttp "carrental/backend/internal/http"
	"carrental/backend/internal/repository"
	"carrental/backend/internal/service"
	"carrental/backend/migrations"
)

func main() {
	databaseURL := os.Getenv("DATABASE_URL")
	if databaseURL == "" {
		databaseURL = "postgres://carrental:carrental_dev@localhost:5432/carrental?sslmode=disable"
	}

	startupContext, cancelStartup := context.WithTimeout(context.Background(), 10*time.Second)
	pool, err := pgxpool.New(startupContext, databaseURL)
	if err != nil {
		cancelStartup()
		log.Fatalf("configure PostgreSQL connection: %v", err)
	}
	if err := pool.Ping(startupContext); err != nil {
		pool.Close()
		cancelStartup()
		log.Fatalf("connect to PostgreSQL: %v", err)
	}
	if err := migrations.Apply(startupContext, pool); err != nil {
		pool.Close()
		cancelStartup()
		log.Fatalf("apply database migrations: %v", err)
	}
	cancelStartup()
	defer pool.Close()

	if err := service.ValidateJWTSecret(); err != nil {
		log.Fatalf("validate JWT configuration: %v", err)
	}

	if os.Getenv("GIN_MODE") == "" {
		gin.SetMode(gin.ReleaseMode)
	}
	router := gin.New()
	router.Use(gin.Recovery(), apihttp.LoggerMiddleware())
	router.Use(apihttp.CorsMiddleware(envOrDefault("CORS_ORIGIN", "http://localhost:5173")))
	router.Use(apihttp.BodyLimitMiddleware(1 << 20))
	router.GET("/health", apihttp.HealthHandler(pool))

	users := repository.NewUserRepository(pool)
	cars := repository.NewCarRepository(pool)
	bookings := repository.NewBookingRepository(pool)
	favorites := repository.NewFavoriteRepository(pool)
	reviews := repository.NewReviewRepository(pool)

	authHandler := apihttp.NewAuthHandler(users)
	carHandler := apihttp.NewCarHandler(cars)
	bookingHandler := apihttp.NewBookingHandler(bookings)
	favoriteHandler := apihttp.NewFavoriteHandler(favorites)
	reviewHandler := apihttp.NewReviewHandler(reviews)
	adminHandler := apihttp.NewAdminHandler(pool, bookings)

	api := router.Group("/api/v1")
	auth := api.Group("/auth")
	auth.Use(apihttp.AuthRateLimitMiddleware())
	auth.POST("/register", authHandler.Register)
	auth.POST("/login", authHandler.Login)
	auth.POST("/refresh", authHandler.Refresh)
	auth.POST("/logout", authHandler.Logout)

	api.GET("/cars", carHandler.List)
	api.GET("/cars/:id", carHandler.Get)
	api.GET("/cars/:id/availability", bookingHandler.Availability)
	api.GET("/cars/:id/reviews", reviewHandler.List)

	protected := api.Group("")
	protected.Use(apihttp.AuthMiddleware())
	protected.GET("/bookings", bookingHandler.List)
	protected.POST("/bookings", bookingHandler.Create)
	protected.PATCH("/bookings/:id/cancel", bookingHandler.Cancel)
	protected.GET("/favorites", favoriteHandler.List)
	protected.POST("/favorites/:carId", favoriteHandler.Add)
	protected.DELETE("/favorites/:carId", favoriteHandler.Remove)
	protected.POST("/reviews", reviewHandler.Create)

	admin := protected.Group("/admin")
	admin.Use(apihttp.AdminMiddleware())
	admin.GET("/stats", adminHandler.Stats)
	admin.GET("/bookings", adminHandler.ListBookings)
	admin.PATCH("/bookings/:id/status", adminHandler.UpdateBookingStatus)
	admin.POST("/cars", carHandler.Create)
	admin.PUT("/cars/:id", carHandler.Update)
	admin.DELETE("/cars/:id", carHandler.Delete)

	server := &http.Server{
		Addr:              envOrDefault("HTTP_ADDR", ":8080"),
		Handler:           router,
		ReadHeaderTimeout: 5 * time.Second,
		ReadTimeout:       15 * time.Second,
		WriteTimeout:      30 * time.Second,
		IdleTimeout:       60 * time.Second,
		MaxHeaderBytes:    1 << 20,
	}

	serverErrors := make(chan error, 1)
	go func() {
		log.Printf("CarRental API listening on %s", server.Addr)
		serverErrors <- server.ListenAndServe()
	}()

	shutdownContext, stop := signal.NotifyContext(context.Background(), os.Interrupt, syscall.SIGTERM)
	defer stop()

	select {
	case err := <-serverErrors:
		if !errors.Is(err, http.ErrServerClosed) {
			log.Fatalf("HTTP server: %v", err)
		}
	case <-shutdownContext.Done():
		ctx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
		defer cancel()
		if err := server.Shutdown(ctx); err != nil {
			log.Fatalf("shut down HTTP server: %v", err)
		}
	}
}

func envOrDefault(key, fallback string) string {
	if value := os.Getenv(key); value != "" {
		return value
	}
	return fallback
}
