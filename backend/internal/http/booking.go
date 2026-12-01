package http

import (
	"errors"
	"net/http"
	"strconv"
	"time"

	"github.com/gin-gonic/gin"

	"carrental/backend/internal/domain"
	"carrental/backend/internal/repository"
	"carrental/backend/internal/service"
)

type CreateBookingRequest struct {
	CarID     int64               `json:"carId" binding:"required"`
	StartDate string              `json:"startDate" binding:"required,datetime=2006-01-02"`
	EndDate   string              `json:"endDate" binding:"required,datetime=2006-01-02"`
	Extras    domain.BookingExtras `json:"extras"`
}

type BookingHandler struct {
	bookings *repository.BookingRepository
}

func NewBookingHandler(bookings *repository.BookingRepository) *BookingHandler {
	return &BookingHandler{bookings: bookings}
}

func (handler *BookingHandler) Create(c *gin.Context) {
	var request CreateBookingRequest
	if err := c.ShouldBindJSON(&request); err != nil {
		c.JSON(http.StatusBadRequest, ErrorResponse{Error: err.Error(), Code: "VALIDATION_ERROR"})
		return
	}
	start, _ := time.Parse("2006-01-02", request.StartDate)
	end, _ := time.Parse("2006-01-02", request.EndDate)
	price, err := handler.bookings.GetCarPrice(c.Request.Context(), request.CarID)
	if err != nil {
		c.JSON(http.StatusNotFound, ErrorResponse{Error: "car not found", Code: "CAR_NOT_FOUND"})
		return
	}
	total, err := service.CalculatePrice(price, start, end, request.Extras)
	if err != nil {
		c.JSON(http.StatusBadRequest, ErrorResponse{Error: err.Error(), Code: "INVALID_DATE_RANGE"})
		return
	}
	booking, err := handler.bookings.Create(c.Request.Context(), domain.BookingInput{
		CarID: request.CarID, UserID: c.MustGet(currentUserKey).(domain.User).ID,
		StartDate: start, EndDate: end, Extras: request.Extras,
	}, total)
	if err != nil {
		if errors.Is(err, repository.ErrBookingOverlap) {
			c.JSON(http.StatusConflict, ErrorResponse{Error: err.Error(), Code: "DATE_OVERLAP"})
			return
		}
		c.JSON(http.StatusInternalServerError, ErrorResponse{Error: "could not create booking", Code: "INTERNAL_ERROR"})
		return
	}
	c.JSON(http.StatusCreated, booking)
}

func (handler *BookingHandler) List(c *gin.Context) {
	user := c.MustGet(currentUserKey).(domain.User)
	bookings, err := handler.bookings.ListByUser(c.Request.Context(), user.ID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, ErrorResponse{Error: "could not load bookings", Code: "INTERNAL_ERROR"})
		return
	}
	c.JSON(http.StatusOK, gin.H{"items": bookings, "total": len(bookings)})
}

func (handler *BookingHandler) Cancel(c *gin.Context) {
	bookingID, err := strconv.ParseInt(c.Param("id"), 10, 64)
	if err != nil {
		c.JSON(http.StatusBadRequest, ErrorResponse{Error: "invalid booking id", Code: "VALIDATION_ERROR"})
		return
	}
	user := c.MustGet(currentUserKey).(domain.User)
	if err := handler.bookings.CancelForUser(c.Request.Context(), bookingID, user.ID); err != nil {
		c.JSON(http.StatusConflict, ErrorResponse{Error: err.Error(), Code: "CANNOT_CANCEL"})
		return
	}
	c.Status(http.StatusNoContent)
}
