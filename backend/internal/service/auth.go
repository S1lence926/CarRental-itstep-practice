package service

import (
	"crypto/rand"
	"crypto/sha256"
	"encoding/hex"
	"errors"
	"fmt"
	"os"
	"time"

	"github.com/golang-jwt/jwt/v5"
	"golang.org/x/crypto/bcrypt"

	"carrental/backend/internal/domain"
)

var (
	ErrInvalidCredentials = errors.New("invalid email or password")
	ErrEmailExists        = errors.New("email already exists")
)

const (
	developmentJWTSecret = "development-only-secret"
	minProductionSecret  = 32
)

// ValidateJWTSecret fails fast when a production deployment would sign tokens
// with a known or missing secret.
func ValidateJWTSecret() error {
	secret := os.Getenv("JWT_SECRET")
	if os.Getenv("APP_ENV") != "production" {
		return nil
	}
	if len(secret) < minProductionSecret || secret == developmentJWTSecret || secret == "change-me-in-production" {
		return fmt.Errorf("JWT_SECRET must be a unique value of at least %d characters in production", minProductionSecret)
	}
	return nil
}

func jwtSecret() (string, error) {
	if err := ValidateJWTSecret(); err != nil {
		return "", err
	}
	secret := os.Getenv("JWT_SECRET")
	if secret == "" {
		secret = developmentJWTSecret
	}
	return secret, nil
}

func HashPassword(password string) (string, error) {
	hash, err := bcrypt.GenerateFromPassword([]byte(password), bcrypt.DefaultCost)
	return string(hash), err
}

func VerifyPassword(hash, password string) bool {
	return bcrypt.CompareHashAndPassword([]byte(hash), []byte(password)) == nil
}

func CreateAccessToken(user domain.User) (string, error) {
	secret, err := jwtSecret()
	if err != nil {
		return "", err
	}
	claims := jwt.MapClaims{
		"sub":   user.ID,
		"email": user.Email,
		"role":  user.Role,
		"exp":   time.Now().Add(15 * time.Minute).Unix(),
		"iat":   time.Now().Unix(),
	}
	return jwt.NewWithClaims(jwt.SigningMethodHS256, claims).SignedString([]byte(secret))
}

func CreateRefreshToken() (raw string, hash string, err error) {
	bytes := make([]byte, 32)
	if _, err = rand.Read(bytes); err != nil {
		return "", "", err
	}
	raw = hex.EncodeToString(bytes)
	sum := sha256.Sum256([]byte(raw))
	hash = hex.EncodeToString(sum[:])
	return raw, hash, nil
}

func HashRefreshToken(raw string) string {
	sum := sha256.Sum256([]byte(raw))
	return hex.EncodeToString(sum[:])
}

func ParseAccessToken(raw string) (domain.User, error) {
	secret, err := jwtSecret()
	if err != nil {
		return domain.User{}, err
	}
	token, err := jwt.Parse(raw, func(token *jwt.Token) (any, error) {
		if token.Method != jwt.SigningMethodHS256 {
			return nil, errors.New("unexpected signing method")
		}
		return []byte(secret), nil
	})
	if err != nil || !token.Valid {
		return domain.User{}, errors.New("invalid access token")
	}
	claims, ok := token.Claims.(jwt.MapClaims)
	if !ok {
		return domain.User{}, errors.New("invalid token claims")
	}
	id, _ := claims["sub"].(float64)
	email, _ := claims["email"].(string)
	role, _ := claims["role"].(string)
	return domain.User{ID: int64(id), Email: email, Role: domain.UserRole(role)}, nil
}
