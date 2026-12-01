package http

import (
	"net/http"
	"strconv"

	"github.com/gin-gonic/gin"

	"carrental/backend/internal/domain"
	"carrental/backend/internal/repository"
)

type FavoriteHandler struct {
	favorites *repository.FavoriteRepository
}

func NewFavoriteHandler(favorites *repository.FavoriteRepository) *FavoriteHandler {
	return &FavoriteHandler{favorites: favorites}
}

func (handler *FavoriteHandler) List(c *gin.Context) {
	user := c.MustGet(currentUserKey).(domain.User)
	ids, err := handler.favorites.ListCarIDs(c.Request.Context(), user.ID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, ErrorResponse{Error: "could not load favorites", Code: "INTERNAL_ERROR"})
		return
	}
	c.JSON(http.StatusOK, gin.H{"items": ids, "total": len(ids)})
}

func (handler *FavoriteHandler) Add(c *gin.Context) {
	carID, err := strconv.ParseInt(c.Param("carId"), 10, 64)
	if err != nil {
		c.JSON(http.StatusBadRequest, ErrorResponse{Error: "invalid car id", Code: "VALIDATION_ERROR"})
		return
	}
	user := c.MustGet(currentUserKey).(domain.User)
	if err := handler.favorites.Add(c.Request.Context(), user.ID, carID); err != nil {
		c.JSON(http.StatusInternalServerError, ErrorResponse{Error: "could not add favorite", Code: "INTERNAL_ERROR"})
		return
	}
	c.Status(http.StatusNoContent)
}

func (handler *FavoriteHandler) Remove(c *gin.Context) {
	carID, err := strconv.ParseInt(c.Param("carId"), 10, 64)
	if err != nil {
		c.JSON(http.StatusBadRequest, ErrorResponse{Error: "invalid car id", Code: "VALIDATION_ERROR"})
		return
	}
	user := c.MustGet(currentUserKey).(domain.User)
	if err := handler.favorites.Remove(c.Request.Context(), user.ID, carID); err != nil {
		c.JSON(http.StatusInternalServerError, ErrorResponse{Error: "could not remove favorite", Code: "INTERNAL_ERROR"})
		return
	}
	c.Status(http.StatusNoContent)
}
