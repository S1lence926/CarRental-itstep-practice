package http

import (
	"context"
	"errors"
	"net/http"
	"net/mail"
	"strings"
	"time"

	"github.com/gin-gonic/gin"

	"carrental/backend/internal/domain"
	"carrental/backend/internal/repository"
	"carrental/backend/internal/service"
)

// UserStore is the subset of repository.UserRepository used by AuthHandler.
// Keeping it as an interface makes the handler testable without PostgreSQL.
type UserStore interface {
	Create(ctx context.Context, email, passwordHash, fullName, phone string) (domain.User, error)
	FindByEmail(ctx context.Context, email string) (domain.User, error)
	FindByID(ctx context.Context, userID int64) (domain.User, error)
	CreateRefreshToken(ctx context.Context, userID int64, tokenHash string, expiresAt time.Time) error
	FindRefreshToken(ctx context.Context, tokenHash string) (int64, error)
	RevokeRefreshToken(ctx context.Context, tokenHash string) error
}

type AuthHandler struct {
	users UserStore
}

func NewAuthHandler(users UserStore) *AuthHandler {
	return &AuthHandler{users: users}
}

type sessionResponse struct {
	AccessToken  string      `json:"accessToken"`
	RefreshToken string      `json:"refreshToken"`
	User         domain.User `json:"user"`
}

func normalizeEmail(email string) string {
	return strings.ToLower(strings.TrimSpace(email))
}

func validEmail(email string) bool {
	address, err := mail.ParseAddress(email)
	return err == nil && address.Address == email
}

func (handler *AuthHandler) Register(c *gin.Context) {
	var request RegisterRequest
	if err := c.ShouldBindJSON(&request); err != nil {
		c.JSON(http.StatusBadRequest, ErrorResponse{Error: err.Error(), Code: "VALIDATION_ERROR"})
		return
	}
	request.Email = normalizeEmail(request.Email)
	if !validEmail(request.Email) {
		c.JSON(http.StatusBadRequest, ErrorResponse{Error: "a valid email is required", Code: "VALIDATION_ERROR"})
		return
	}
	fullName := strings.TrimSpace(request.FullName)
	if len([]rune(fullName)) < 2 {
		c.JSON(http.StatusBadRequest, ErrorResponse{Error: "full name must contain at least 2 characters", Code: "VALIDATION_ERROR"})
		return
	}

	passwordHash, err := service.HashPassword(request.Password)
	if err != nil {
		c.JSON(http.StatusInternalServerError, ErrorResponse{Error: "could not hash password", Code: "INTERNAL_ERROR"})
		return
	}
	user, err := handler.users.Create(c.Request.Context(), request.Email, passwordHash, fullName, strings.TrimSpace(request.Phone))
	if err != nil {
		if errors.Is(err, repository.ErrEmailExists) {
			c.JSON(http.StatusConflict, ErrorResponse{Error: "email already exists", Code: "EMAIL_EXISTS"})
			return
		}
		c.JSON(http.StatusInternalServerError, ErrorResponse{Error: "could not create user", Code: "INTERNAL_ERROR"})
		return
	}

	session, err := handler.issueSession(c.Request.Context(), user)
	if err != nil {
		c.JSON(http.StatusInternalServerError, ErrorResponse{Error: "could not create session", Code: "INTERNAL_ERROR"})
		return
	}
	c.JSON(http.StatusCreated, session)
}

func (handler *AuthHandler) Login(c *gin.Context) {
	var request LoginRequest
	if err := c.ShouldBindJSON(&request); err != nil {
		c.JSON(http.StatusBadRequest, ErrorResponse{Error: err.Error(), Code: "VALIDATION_ERROR"})
		return
	}
	email := normalizeEmail(request.Email)
	if !validEmail(email) {
		c.JSON(http.StatusUnauthorized, ErrorResponse{Error: "invalid email or password", Code: "INVALID_CREDENTIALS"})
		return
	}
	user, err := handler.users.FindByEmail(c.Request.Context(), email)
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
	session, err := handler.issueSession(c.Request.Context(), user)
	if err != nil {
		c.JSON(http.StatusInternalServerError, ErrorResponse{Error: "could not create session", Code: "INTERNAL_ERROR"})
		return
	}
	c.JSON(http.StatusOK, session)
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
	session, err := handler.issueSession(c.Request.Context(), user)
	if err != nil {
		c.JSON(http.StatusInternalServerError, ErrorResponse{Error: "could not create session", Code: "INTERNAL_ERROR"})
		return
	}
	c.JSON(http.StatusOK, session)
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

func (handler *AuthHandler) issueSession(ctx context.Context, user domain.User) (sessionResponse, error) {
	accessToken, err := service.CreateAccessToken(user)
	if err != nil {
		return sessionResponse{}, err
	}
	rawRefresh, refreshHash, err := service.CreateRefreshToken()
	if err != nil {
		return sessionResponse{}, err
	}
	if err := handler.users.CreateRefreshToken(ctx, user.ID, refreshHash, time.Now().Add(30*24*time.Hour)); err != nil {
		return sessionResponse{}, err
	}
	return sessionResponse{
		AccessToken:  accessToken,
		RefreshToken: rawRefresh,
		User:         user,
	}, nil
}
