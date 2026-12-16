package http

import (
	"errors"
	"net/http"
	"strconv"

	"github.com/gin-gonic/gin"
	"github.com/jackc/pgx/v5/pgxpool"

	"carrental/backend/internal/domain"
	"carrental/backend/internal/repository"
)

type AdminHandler struct {
	pool     *pgxpool.Pool
	bookings *repository.BookingRepository
}

func NewAdminHandler(pool *pgxpool.Pool, bookings *repository.BookingRepository) *AdminHandler {
	return &AdminHandler{pool: pool, bookings: bookings}
}

func (handler *AdminHandler) Stats(c *gin.Context) {
	var revenue int64
	var activeBookings int
	var totalCars int
	if err := handler.pool.QueryRow(c.Request.Context(), `
		SELECT COALESCE(SUM(total), 0)
		FROM bookings WHERE status IN ('confirmed', 'active', 'completed')`).Scan(&revenue); err != nil {
		c.JSON(http.StatusInternalServerError, ErrorResponse{Error: "could not load revenue", Code: "INTERNAL_ERROR"})
		return
	}
	if err := handler.pool.QueryRow(c.Request.Context(), `
		SELECT COUNT(*) FROM bookings WHERE status IN ('pending', 'confirmed', 'active')`).Scan(&activeBookings); err != nil {
		c.JSON(http.StatusInternalServerError, ErrorResponse{Error: "could not load bookings", Code: "INTERNAL_ERROR"})
		return
	}
	if err := handler.pool.QueryRow(c.Request.Context(), `SELECT COUNT(*) FROM cars`).Scan(&totalCars); err != nil {
		c.JSON(http.StatusInternalServerError, ErrorResponse{Error: "could not load cars", Code: "INTERNAL_ERROR"})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"revenue":        revenue,
		"activeBookings": activeBookings,
		"totalCars":      totalCars,
	})
}

func (handler *AdminHandler) ListBookings(c *gin.Context) {
	bookings, err := handler.bookings.ListAll(c.Request.Context())
	if err != nil {
		c.JSON(http.StatusInternalServerError, ErrorResponse{Error: "could not load bookings", Code: "INTERNAL_ERROR"})
		return
	}
	c.JSON(http.StatusOK, gin.H{"items": bookings, "total": len(bookings)})
}

type UpdateBookingStatusRequest struct {
	Status string `json:"status" binding:"required"`
}

func (handler *AdminHandler) UpdateBookingStatus(c *gin.Context) {
	bookingID, err := strconv.ParseInt(c.Param("id"), 10, 64)
	if err != nil {
		c.JSON(http.StatusBadRequest, ErrorResponse{Error: "invalid booking id", Code: "VALIDATION_ERROR"})
		return
	}
	var request UpdateBookingStatusRequest
	if err := c.ShouldBindJSON(&request); err != nil {
		c.JSON(http.StatusBadRequest, ErrorResponse{Error: err.Error(), Code: "VALIDATION_ERROR"})
		return
	}
	status := domain.BookingStatus(request.Status)
	if !status.IsValid() {
		c.JSON(http.StatusBadRequest, ErrorResponse{Error: "invalid booking status", Code: "VALIDATION_ERROR"})
		return
	}
	if err := handler.bookings.UpdateStatus(c.Request.Context(), bookingID, status); err != nil {
		if errors.Is(err, repository.ErrBookingNotFound) {
			c.JSON(http.StatusNotFound, ErrorResponse{Error: "booking not found", Code: "BOOKING_NOT_FOUND"})
			return
		}
		c.JSON(http.StatusInternalServerError, ErrorResponse{Error: "could not update booking", Code: "INTERNAL_ERROR"})
		return
	}
	c.Status(http.StatusNoContent)
}
