package http

import (
	"errors"
	"net/http"
	"strconv"

	"github.com/gin-gonic/gin"

	"carrental/backend/internal/domain"
	"carrental/backend/internal/repository"
)

type CreateReviewRequest struct {
	BookingID int64  `json:"bookingId" binding:"required"`
	Rating    int    `json:"rating" binding:"required,gte=1,lte=5"`
	Comment   string `json:"comment" binding:"max=2000"`
}

type ReviewHandler struct {
	reviews *repository.ReviewRepository
}

func NewReviewHandler(reviews *repository.ReviewRepository) *ReviewHandler {
	return &ReviewHandler{reviews: reviews}
}

func (handler *ReviewHandler) List(c *gin.Context) {
	carID, err := strconv.ParseInt(c.Param("id"), 10, 64)
	if err != nil {
		c.JSON(http.StatusBadRequest, ErrorResponse{Error: "invalid car id", Code: "VALIDATION_ERROR"})
		return
	}
	reviews, err := handler.reviews.ListByCar(c.Request.Context(), carID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, ErrorResponse{Error: "could not load reviews", Code: "INTERNAL_ERROR"})
		return
	}
	c.JSON(http.StatusOK, gin.H{"items": reviews, "total": len(reviews)})
}

func (handler *ReviewHandler) Create(c *gin.Context) {
	var request CreateReviewRequest
	if err := c.ShouldBindJSON(&request); err != nil {
		c.JSON(http.StatusBadRequest, ErrorResponse{Error: err.Error(), Code: "VALIDATION_ERROR"})
		return
	}
	user := c.MustGet(currentUserKey).(domain.User)
	review, err := handler.reviews.Create(c.Request.Context(), user.ID, request.BookingID, request.Rating, request.Comment)
	if err != nil {
		if errors.Is(err, repository.ErrReviewNotAllowed) {
			c.JSON(http.StatusConflict, ErrorResponse{Error: err.Error(), Code: "REVIEW_NOT_ALLOWED"})
			return
		}
		if errors.Is(err, repository.ErrReviewExists) {
			c.JSON(http.StatusConflict, ErrorResponse{Error: err.Error(), Code: "REVIEW_EXISTS"})
			return
		}
		c.JSON(http.StatusInternalServerError, ErrorResponse{Error: "could not create review", Code: "INTERNAL_ERROR"})
		return
	}
	c.JSON(http.StatusCreated, review)
}
