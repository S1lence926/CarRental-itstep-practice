package http

import (
	"context"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"

	"github.com/gin-gonic/gin"

	"carrental/backend/internal/domain"
	"carrental/backend/internal/repository"
	"carrental/backend/internal/service"
)

type fakeUserStore struct {
	users      map[string]domain.User
	refresh    map[string]int64
	createErr  error
	findErr    error
	nextUserID int64
}

func newFakeUserStore() *fakeUserStore {
	return &fakeUserStore{
		users:      make(map[string]domain.User),
		refresh:    make(map[string]int64),
		nextUserID: 1,
	}
}

func (store *fakeUserStore) Create(_ context.Context, email, passwordHash, fullName, phone string) (domain.User, error) {
	if store.createErr != nil {
		return domain.User{}, store.createErr
	}
	user := domain.User{
		ID:           store.nextUserID,
		Email:        email,
		PasswordHash: passwordHash,
		FullName:     fullName,
		Phone:        phone,
		Role:         domain.UserRoleUser,
		CreatedAt:    time.Now(),
	}
	store.nextUserID++
	store.users[email] = user
	return user, nil
}

func (store *fakeUserStore) FindByEmail(_ context.Context, email string) (domain.User, error) {
	if store.findErr != nil {
		return domain.User{}, store.findErr
	}
	user, ok := store.users[email]
	if !ok {
		return domain.User{}, repository.ErrUserNotFound
	}
	return user, nil
}

func (store *fakeUserStore) FindByID(_ context.Context, userID int64) (domain.User, error) {
	for _, user := range store.users {
		if user.ID == userID {
			return user, nil
		}
	}
	return domain.User{}, repository.ErrUserNotFound
}

func (store *fakeUserStore) CreateRefreshToken(_ context.Context, userID int64, tokenHash string, _ time.Time) error {
	store.refresh[tokenHash] = userID
	return nil
}

func (store *fakeUserStore) FindRefreshToken(_ context.Context, tokenHash string) (int64, error) {
	userID, ok := store.refresh[tokenHash]
	if !ok {
		return 0, repository.ErrRefreshTokenNotFound
	}
	return userID, nil
}

func (store *fakeUserStore) RevokeRefreshToken(_ context.Context, tokenHash string) error {
	delete(store.refresh, tokenHash)
	return nil
}

func testRouter(store *fakeUserStore) *gin.Engine {
	gin.SetMode(gin.TestMode)
	router := gin.New()
	handler := NewAuthHandler(store)
	router.POST("/api/v1/auth/register", handler.Register)
	router.POST("/api/v1/auth/login", handler.Login)
	router.POST("/api/v1/auth/refresh", handler.Refresh)
	router.POST("/api/v1/auth/logout", handler.Logout)
	return router
}

func performRequest(t *testing.T, router http.Handler, path, body string) *httptest.ResponseRecorder {
	t.Helper()
	request := httptest.NewRequest(http.MethodPost, path, strings.NewReader(body))
	request.Header.Set("Content-Type", "application/json")
	response := httptest.NewRecorder()
	router.ServeHTTP(response, request)
	return response
}

func TestRegisterCreatesSessionAndNormalizesEmail(t *testing.T) {
	store := newFakeUserStore()
	response := performRequest(t, testRouter(store), "/api/v1/auth/register",
		`{"email":"  User@Example.COM ","password":"password123","fullName":"Test User","phone":"+77001234567"}`)

	if response.Code != http.StatusCreated {
		t.Fatalf("status = %d, want %d: %s", response.Code, http.StatusCreated, response.Body.String())
	}
	var session sessionResponse
	if err := json.Unmarshal(response.Body.Bytes(), &session); err != nil {
		t.Fatal(err)
	}
	if session.AccessToken == "" || session.RefreshToken == "" {
		t.Fatal("register must return access and refresh tokens")
	}
	if session.User.Email != "user@example.com" {
		t.Fatalf("email = %q, want normalized user@example.com", session.User.Email)
	}
	if _, ok := store.users["user@example.com"]; !ok {
		t.Fatal("user must be stored with normalized email")
	}
}

func TestRegisterRejectsInvalidPayload(t *testing.T) {
	response := performRequest(t, testRouter(newFakeUserStore()), "/api/v1/auth/register",
		`{"email":"bad","password":"short"}`)
	if response.Code != http.StatusBadRequest {
		t.Fatalf("status = %d, want %d", response.Code, http.StatusBadRequest)
	}
}

func TestRegisterDuplicateEmail(t *testing.T) {
	store := newFakeUserStore()
	store.createErr = repository.ErrEmailExists
	response := performRequest(t, testRouter(store), "/api/v1/auth/register",
		`{"email":"user@example.com","password":"password123","fullName":"Test User"}`)
	if response.Code != http.StatusConflict {
		t.Fatalf("status = %d, want %d", response.Code, http.StatusConflict)
	}
}

func TestLoginSuccessAndWrongPassword(t *testing.T) {
	store := newFakeUserStore()
	hash, err := service.HashPassword("password123")
	if err != nil {
		t.Fatal(err)
	}
	store.users["user@example.com"] = domain.User{
		ID: 7, Email: "user@example.com", PasswordHash: hash, Role: domain.UserRoleUser,
	}
	router := testRouter(store)

	ok := performRequest(t, router, "/api/v1/auth/login", `{"email":"USER@example.com","password":"password123"}`)
	if ok.Code != http.StatusOK {
		t.Fatalf("login status = %d, want 200: %s", ok.Code, ok.Body.String())
	}

	wrong := performRequest(t, router, "/api/v1/auth/login", `{"email":"user@example.com","password":"wrong-password"}`)
	if wrong.Code != http.StatusUnauthorized {
		t.Fatalf("wrong password status = %d, want 401", wrong.Code)
	}
}

func TestRefreshRotatesRefreshToken(t *testing.T) {
	store := newFakeUserStore()
	store.users["user@example.com"] = domain.User{ID: 3, Email: "user@example.com", Role: domain.UserRoleUser}
	oldHash := service.HashRefreshToken("old-refresh-token")
	store.refresh[oldHash] = 3

	response := performRequest(t, testRouter(store), "/api/v1/auth/refresh", `{"refreshToken":"old-refresh-token"}`)
	if response.Code != http.StatusOK {
		t.Fatalf("status = %d, want 200: %s", response.Code, response.Body.String())
	}
	if _, exists := store.refresh[oldHash]; exists {
		t.Fatal("old refresh token must be revoked")
	}
	var session sessionResponse
	if err := json.Unmarshal(response.Body.Bytes(), &session); err != nil {
		t.Fatal(err)
	}
	if session.RefreshToken == "" || session.RefreshToken == "old-refresh-token" {
		t.Fatal("a new refresh token must be issued")
	}
}
