package http

import (
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"errors"
	"net/http"
	"strconv"

	"github.com/gin-gonic/gin"

	"carrental/backend/internal/cache"
	"carrental/backend/internal/domain"
	"carrental/backend/internal/repository"
)

type CarHandler struct {
	cars  *repository.CarRepository
	cache *cache.CatalogCache
}

func NewCarHandler(cars *repository.CarRepository) *CarHandler {
	return &CarHandler{cars: cars, cache: cache.NewCatalogCache()}
}

func (handler *CarHandler) List(c *gin.Context) {
	cacheKeyInput := c.Request.URL.RawQuery
	if cacheKeyInput == "" {
		cacheKeyInput = "default"
	}
	sum := sha256.Sum256([]byte(cacheKeyInput))
	cacheKey := hex.EncodeToString(sum[:])
	if cached, err := handler.cache.Get(c.Request.Context(), cacheKey); err == nil {
		c.Data(http.StatusOK, "application/json", cached)
		return
	}
	seats, _ := strconv.Atoi(c.Query("seats"))
	maxPrice, _ := strconv.ParseInt(c.Query("maxPrice"), 10, 64)
	cars, err := handler.cars.List(c.Request.Context(), repository.CarFilters{
		Query: c.Query("q"), Brand: c.Query("brand"),
		CarClass: c.Query("class"), Transmission: c.Query("transmission"),
		Seats: seats, MaxPrice: maxPrice,
	})
	if err != nil {
		c.JSON(http.StatusInternalServerError, ErrorResponse{Error: "could not load cars", Code: "INTERNAL_ERROR"})
		return
	}
	payload := gin.H{"items": cars, "total": len(cars)}
	encoded, err := json.Marshal(payload)
	if err == nil {
		_ = handler.cache.Set(c.Request.Context(), cacheKey, encoded)
	}
	c.Data(http.StatusOK, "application/json", encoded)
}

func (handler *CarHandler) Get(c *gin.Context) {
	carID, err := strconv.ParseInt(c.Param("id"), 10, 64)
	if err != nil {
		c.JSON(http.StatusBadRequest, ErrorResponse{Error: "invalid car id", Code: "VALIDATION_ERROR"})
		return
	}
	car, err := handler.cars.Get(c.Request.Context(), carID)
	if err != nil {
		c.JSON(http.StatusNotFound, ErrorResponse{Error: "car not found", Code: "CAR_NOT_FOUND"})
		return
	}
	c.JSON(http.StatusOK, car)
}

func (handler *CarHandler) Create(c *gin.Context) {
	var car domain.Car
	if err := c.ShouldBindJSON(&car); err != nil {
		c.JSON(http.StatusBadRequest, ErrorResponse{Error: err.Error(), Code: "VALIDATION_ERROR"})
		return
	}
	created, err := handler.cars.Create(c.Request.Context(), car)
	if err != nil {
		c.JSON(http.StatusInternalServerError, ErrorResponse{Error: "could not create car", Code: "INTERNAL_ERROR"})
		return
	}
	_ = handler.cache.Delete(c.Request.Context())
	c.JSON(http.StatusCreated, created)
}

func (handler *CarHandler) Update(c *gin.Context) {
	carID, err := strconv.ParseInt(c.Param("id"), 10, 64)
	if err != nil {
		c.JSON(http.StatusBadRequest, ErrorResponse{Error: "invalid car id", Code: "VALIDATION_ERROR"})
		return
	}
	var car domain.Car
	if err := c.ShouldBindJSON(&car); err != nil {
		c.JSON(http.StatusBadRequest, ErrorResponse{Error: err.Error(), Code: "VALIDATION_ERROR"})
		return
	}
	updated, err := handler.cars.Update(c.Request.Context(), carID, car)
	if err != nil {
		c.JSON(http.StatusNotFound, ErrorResponse{Error: "car not found", Code: "CAR_NOT_FOUND"})
		return
	}
	_ = handler.cache.Delete(c.Request.Context())
	c.JSON(http.StatusOK, updated)
}

func (handler *CarHandler) Delete(c *gin.Context) {
	carID, err := strconv.ParseInt(c.Param("id"), 10, 64)
	if err != nil {
		c.JSON(http.StatusBadRequest, ErrorResponse{Error: "invalid car id", Code: "VALIDATION_ERROR"})
		return
	}
	if err := handler.cars.Delete(c.Request.Context(), carID); err != nil {
		if errors.Is(err, repository.ErrCarInUse) {
			c.JSON(http.StatusConflict, ErrorResponse{Error: err.Error(), Code: "CAR_IN_USE"})
			return
		}
		c.JSON(http.StatusNotFound, ErrorResponse{Error: "car not found", Code: "CAR_NOT_FOUND"})
		return
	}
	_ = handler.cache.Delete(c.Request.Context())
	c.Status(http.StatusNoContent)
}
