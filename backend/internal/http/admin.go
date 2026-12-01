package http

import (
	"net/http"

	"github.com/gin-gonic/gin"
	"github.com/jackc/pgx/v5/pgxpool"
)

type AdminHandler struct {
	pool *pgxpool.Pool
}

func NewAdminHandler(pool *pgxpool.Pool) *AdminHandler {
	return &AdminHandler{pool: pool}
}

func (handler *AdminHandler) Stats(c *gin.Context) {
	var revenue int64
	var activeBookings int
	var totalCars int
	_ = handler.pool.QueryRow(c.Request.Context(), `
		SELECT COALESCE(SUM(total), 0)
		FROM bookings WHERE status IN ('confirmed', 'active', 'completed')`).Scan(&revenue)
	_ = handler.pool.QueryRow(c.Request.Context(), `
		SELECT COUNT(*) FROM bookings WHERE status IN ('pending', 'confirmed', 'active')`).Scan(&activeBookings)
	_ = handler.pool.QueryRow(c.Request.Context(), `SELECT COUNT(*) FROM cars`).Scan(&totalCars)

	c.JSON(http.StatusOK, gin.H{
		"revenue":        revenue,
		"activeBookings": activeBookings,
		"totalCars":      totalCars,
	})
}
