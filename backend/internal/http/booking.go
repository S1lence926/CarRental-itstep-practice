package http

import (
	"errors"
	"net/http"
	"strconv"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/jackc/pgx/v5"

	"carrental/backend/internal/domain"
	"carrental/backend/internal/repository"
	"carrental/backend/internal/service"
)

type CreateBookingRequest struct {
	CarID     int64                `json:"carId" binding:"required"`
	StartDate string               `json:"startDate" binding:"required,datetime=2006-01-02"`
	EndDate   string               `json:"endDate" binding:"required,datetime=2006-01-02"`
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
	start, err := time.Parse("2006-01-02", request.StartDate)
	if err != nil {
		c.JSON(http.StatusBadRequest, ErrorResponse{Error: "invalid start date", Code: "VALIDATION_ERROR"})
		return
	}
	end, err := time.Parse("2006-01-02", request.EndDate)
	if err != nil {
		c.JSON(http.StatusBadRequest, ErrorResponse{Error: "invalid end date", Code: "VALIDATION_ERROR"})
		return
	}
	if err := service.ValidateBookingDates(start, end, time.Now()); err != nil {
		code := "INVALID_DATE_RANGE"
		if errors.Is(err, service.ErrStartDateInPast) {
			code = "START_DATE_IN_PAST"
		}
		if errors.Is(err, service.ErrRentalTooLong) {
			code = "RENTAL_TOO_LONG"
		}
		c.JSON(http.StatusBadRequest, ErrorResponse{Error: err.Error(), Code: code})
		return
	}

	price, available, err := handler.bookings.GetCarForBooking(c.Request.Context(), request.CarID)
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			c.JSON(http.StatusNotFound, ErrorResponse{Error: "car not found", Code: "CAR_NOT_FOUND"})
			return
		}
		c.JSON(http.StatusInternalServerError, ErrorResponse{Error: "could not load car", Code: "INTERNAL_ERROR"})
		return
	}
	if !available {
		c.JSON(http.StatusConflict, ErrorResponse{Error: "car is not available for booking", Code: "CAR_UNAVAILABLE"})
		return
	}

	total, err := service.CalculatePrice(price, start, end, request.Extras)
	if err != nil {
		c.JSON(http.StatusBadRequest, ErrorResponse{Error: err.Error(), Code: "INVALID_DATE_RANGE"})
		return
	}
	user := c.MustGet(currentUserKey).(domain.User)
	booking, err := handler.bookings.Create(c.Request.Context(), domain.BookingInput{
		CarID: request.CarID, UserID: user.ID,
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
		if errors.Is(err, repository.ErrBookingNotFound) {
			c.JSON(http.StatusConflict, ErrorResponse{Error: "booking cannot be cancelled", Code: "CANNOT_CANCEL"})
			return
		}
		c.JSON(http.StatusInternalServerError, ErrorResponse{Error: "could not cancel booking", Code: "INTERNAL_ERROR"})
		return
	}
	c.Status(http.StatusNoContent)
}

func (handler *BookingHandler) Availability(c *gin.Context) {
	carID, err := strconv.ParseInt(c.Param("id"), 10, 64)
	if err != nil {
		c.JSON(http.StatusBadRequest, ErrorResponse{Error: "invalid car id", Code: "VALIDATION_ERROR"})
		return
	}
	now := time.Now()
	from := time.Date(now.Year(), now.Month(), now.Day(), 0, 0, 0, 0, time.UTC)
	to := from.AddDate(0, 0, 90)
	if value := c.Query("from"); value != "" {
		parsed, err := time.Parse("2006-01-02", value)
		if err != nil {
			c.JSON(http.StatusBadRequest, ErrorResponse{Error: "invalid from date", Code: "VALIDATION_ERROR"})
			return
		}
		from = parsed
	}
	if value := c.Query("to"); value != "" {
		parsed, err := time.Parse("2006-01-02", value)
		if err != nil {
			c.JSON(http.StatusBadRequest, ErrorResponse{Error: "invalid to date", Code: "VALIDATION_ERROR"})
			return
		}
		to = parsed
	}
	if to.Before(from) {
		c.JSON(http.StatusBadRequest, ErrorResponse{Error: "to date must be after from date", Code: "INVALID_DATE_RANGE"})
		return
	}
	if to.Sub(from) > 366*24*time.Hour {
		c.JSON(http.StatusBadRequest, ErrorResponse{Error: "availability window cannot exceed one year", Code: "INVALID_DATE_RANGE"})
		return
	}

	dates, err := handler.bookings.ListBookedDates(c.Request.Context(), carID, from, to)
	if err != nil {
		c.JSON(http.StatusInternalServerError, ErrorResponse{Error: "could not load availability", Code: "INTERNAL_ERROR"})
		return
	}
	c.JSON(http.StatusOK, gin.H{"bookedDates": dates})
}
