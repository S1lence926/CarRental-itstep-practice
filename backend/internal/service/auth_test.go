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
}
