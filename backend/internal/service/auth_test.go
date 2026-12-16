package service

import (
	"testing"

	"carrental/backend/internal/domain"
)

func TestPasswordHashAndVerify(t *testing.T) {
	hash, err := HashPassword("StrongPassword123")
	if err != nil {
		t.Fatal(err)
	}
	if !VerifyPassword(hash, "StrongPassword123") {
		t.Fatal("password should verify")
	}
	if VerifyPassword(hash, "wrong-password") {
		t.Fatal("wrong password should not verify")
	}
}

func TestCreateAccessToken(t *testing.T) {
	token, err := CreateAccessToken(domain.User{
		ID:    42,
		Email: "user@example.com",
		Role:  domain.UserRoleUser,
	})
	if err != nil {
		t.Fatal(err)
	}
	if token == "" {
		t.Fatal("token should not be empty")
	}
	parsed, err := ParseAccessToken(token)
	if err != nil {
		t.Fatal(err)
	}
	if parsed.ID != 42 || parsed.Email != "user@example.com" || parsed.Role != domain.UserRoleUser {
		t.Fatalf("parsed token = %+v", parsed)
	}
}

func TestValidateJWTSecret(t *testing.T) {
	t.Run("development allows default", func(t *testing.T) {
		t.Setenv("APP_ENV", "development")
		t.Setenv("JWT_SECRET", "")
		if err := ValidateJWTSecret(); err != nil {
			t.Fatalf("unexpected error: %v", err)
		}
	})
	t.Run("production rejects missing secret", func(t *testing.T) {
		t.Setenv("APP_ENV", "production")
		t.Setenv("JWT_SECRET", "")
		if err := ValidateJWTSecret(); err == nil {
			t.Fatal("expected an error for a missing secret")
		}
	})
	t.Run("production rejects known default", func(t *testing.T) {
		t.Setenv("APP_ENV", "production")
		t.Setenv("JWT_SECRET", "development-only-secret")
		if err := ValidateJWTSecret(); err == nil {
			t.Fatal("expected an error for the development secret")
		}
	})
	t.Run("production accepts long unique secret", func(t *testing.T) {
		t.Setenv("APP_ENV", "production")
		t.Setenv("JWT_SECRET", "a-very-long-production-secret-value-123456")
		if err := ValidateJWTSecret(); err != nil {
			t.Fatalf("unexpected error: %v", err)
		}
	})
}
