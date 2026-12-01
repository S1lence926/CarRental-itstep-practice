package http

import (
	"context"
	"errors"
	"net/http"
	"time"

	"github.com/gin-gonic/gin"

	"carrental/backend/internal/repository"
	"carrental/backend/internal/service"
)

func RegisterPlaceholderHandler(c *gin.Context) {
	var request RegisterRequest
	if err := c.ShouldBindJSON(&request); err != nil {
		c.JSON(http.StatusBadRequest, ErrorResponse{Error: err.Error(), Code: "VALIDATION_ERROR"})
		return
	}
	c.JSON(http.StatusCreated, gin.H{
		"message": "registration endpoint ready",
		"email": request.Email,
	})
}

func LoginPlaceholderHandler(c *gin.Context) {
	var request LoginRequest
	if err := c.ShouldBindJSON(&request); err != nil {
		c.JSON(http.StatusBadRequest, ErrorResponse{Error: err.Error(), Code: "VALIDATION_ERROR"})
		return
	}
	if _, err := service.HashPassword(request.Password); err != nil {
		c.JSON(http.StatusInternalServerError, ErrorResponse{Error: "could not process password", Code: "INTERNAL_ERROR"})
		return
	}
	c.JSON(http.StatusNotImplemented, ErrorResponse{
		Error: "user repository is not configured",
		Code: "NOT_IMPLEMENTED",
	})
}

type AuthHandler struct {
	users *repository.UserRepository
}

func NewAuthHandler(users *repository.UserRepository) *AuthHandler {
	return &AuthHandler{users: users}
}

func (handler *AuthHandler) Register(c *gin.Context) {
	var request RegisterRequest
	if err := c.ShouldBindJSON(&request); err != nil {
		c.JSON(http.StatusBadRequest, ErrorResponse{Error: err.Error(), Code: "VALIDATION_ERROR"})
		return
	}
	passwordHash, err := service.HashPassword(request.Password)
	if err != nil {
		c.JSON(http.StatusInternalServerError, ErrorResponse{Error: "could not hash password", Code: "INTERNAL_ERROR"})
		return
	}
	user, err := handler.users.Create(context.Background(), request.Email, passwordHash, request.FullName, request.Phone)
	if err != nil {
		c.JSON(http.StatusConflict, ErrorResponse{Error: "email already exists", Code: "EMAIL_EXISTS"})
		return
	}
	c.JSON(http.StatusCreated, gin.H{"user": user})
}

func (handler *AuthHandler) Login(c *gin.Context) {
	var request LoginRequest
	if err := c.ShouldBindJSON(&request); err != nil {
		c.JSON(http.StatusBadRequest, ErrorResponse{Error: err.Error(), Code: "VALIDATION_ERROR"})
		return
	}
	user, err := handler.users.FindByEmail(context.Background(), request.Email)
	if err != nil {
		if errors.Is(err, repository.ErrUserNotFound) {
			c.JSON(http.StatusUnauthorized, ErrorResponse{Error: "invalid email or password", Code: "INVALID_CREDENTIALS"})
			return
		}
		c.JSON(http.StatusInternalServerError, ErrorResponse{Error: "could not load user", Code: "INTERNAL_ERROR"})
		return
	}
	if !service.VerifyPassword(user.PasswordHash, request.Password) {
		c.JSON(http.StatusUnauthorized, ErrorResponse{Error: "invalid email or password", Code: "INVALID_CREDENTIALS"})
		return
	}
	accessToken, err := service.CreateAccessToken(user)
	if err != nil {
		c.JSON(http.StatusInternalServerError, ErrorResponse{Error: "could not create access token", Code: "INTERNAL_ERROR"})
		return
	}
	rawRefresh, refreshHash, err := service.CreateRefreshToken()
	if err != nil {
		c.JSON(http.StatusInternalServerError, ErrorResponse{Error: "could not create refresh token", Code: "INTERNAL_ERROR"})
		return
	}
	if err := handler.users.CreateRefreshToken(context.Background(), user.ID, refreshHash, time.Now().Add(30*24*time.Hour)); err != nil {
		c.JSON(http.StatusInternalServerError, ErrorResponse{Error: "could not persist refresh token", Code: "INTERNAL_ERROR"})
		return
	}
	c.JSON(http.StatusOK, gin.H{
		"accessToken":  accessToken,
		"refreshToken": rawRefresh,
		"user":         user,
	})
}

func (handler *AuthHandler) Refresh(c *gin.Context) {
	var request RefreshRequest
	if err := c.ShouldBindJSON(&request); err != nil {
		c.JSON(http.StatusBadRequest, ErrorResponse{Error: err.Error(), Code: "VALIDATION_ERROR"})
		return
	}
	refreshHash := service.HashRefreshToken(request.RefreshToken)
	userID, err := handler.users.FindRefreshToken(c.Request.Context(), refreshHash)
	if err != nil {
		c.JSON(http.StatusUnauthorized, ErrorResponse{Error: "invalid refresh token", Code: "INVALID_REFRESH_TOKEN"})
		return
	}
	user, err := handler.users.FindByID(c.Request.Context(), userID)
	if err != nil {
		c.JSON(http.StatusUnauthorized, ErrorResponse{Error: "user not found", Code: "INVALID_REFRESH_TOKEN"})
		return
	}
	if err := handler.users.RevokeRefreshToken(c.Request.Context(), refreshHash); err != nil {
		c.JSON(http.StatusInternalServerError, ErrorResponse{Error: "could not revoke refresh token", Code: "INTERNAL_ERROR"})
		return
	}
	accessToken, err := service.CreateAccessToken(user)
	if err != nil {
		c.JSON(http.StatusInternalServerError, ErrorResponse{Error: "could not create access token", Code: "INTERNAL_ERROR"})
		return
	}
	rawRefresh, newHash, err := service.CreateRefreshToken()
	if err != nil {
		c.JSON(http.StatusInternalServerError, ErrorResponse{Error: "could not create refresh token", Code: "INTERNAL_ERROR"})
		return
	}
	if err := handler.users.CreateRefreshToken(c.Request.Context(), user.ID, newHash, time.Now().Add(30*24*time.Hour)); err != nil {
		c.JSON(http.StatusInternalServerError, ErrorResponse{Error: "could not persist refresh token", Code: "INTERNAL_ERROR"})
		return
	}
	c.JSON(http.StatusOK, gin.H{
		"accessToken":  accessToken,
		"refreshToken": rawRefresh,
		"user":         user,
	})
}

func (handler *AuthHandler) Logout(c *gin.Context) {
	var request RefreshRequest
	if err := c.ShouldBindJSON(&request); err != nil {
		c.JSON(http.StatusBadRequest, ErrorResponse{Error: err.Error(), Code: "VALIDATION_ERROR"})
		return
	}
	if err := handler.users.RevokeRefreshToken(c.Request.Context(), service.HashRefreshToken(request.RefreshToken)); err != nil {
		c.JSON(http.StatusInternalServerError, ErrorResponse{Error: "could not revoke refresh token", Code: "INTERNAL_ERROR"})
		return
	}
	c.Status(http.StatusNoContent)
}
