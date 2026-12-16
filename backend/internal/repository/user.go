package repository

import (
	"context"
	"errors"
	"time"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgconn"
	"github.com/jackc/pgx/v5/pgxpool"

	"carrental/backend/internal/domain"
)

var (
	ErrUserNotFound = errors.New("user not found")
	ErrEmailExists  = errors.New("email already exists")
)

type UserRepository struct {
	pool *pgxpool.Pool
}

func NewUserRepository(pool *pgxpool.Pool) *UserRepository {
	return &UserRepository{pool: pool}
}

func (repository *UserRepository) Create(ctx context.Context, email, passwordHash, fullName, phone string) (domain.User, error) {
	row := repository.pool.QueryRow(ctx, `
		INSERT INTO users (email, password_hash, full_name, phone)
		VALUES ($1, $2, $3, NULLIF($4, ''))
		RETURNING id, email, password_hash, full_name, COALESCE(phone, ''), role, created_at`,
		email, passwordHash, fullName, phone)

	var user domain.User
	if err := row.Scan(&user.ID, &user.Email, &user.PasswordHash, &user.FullName, &user.Phone, &user.Role, &user.CreatedAt); err != nil {
		var pgErr *pgconn.PgError
		if errors.As(err, &pgErr) && pgErr.Code == "23505" {
			return domain.User{}, ErrEmailExists
		}
		return domain.User{}, err
	}
	return user, nil
}

func (repository *UserRepository) FindByEmail(ctx context.Context, email string) (domain.User, error) {
	row := repository.pool.QueryRow(ctx, `
		SELECT id, email, password_hash, full_name, COALESCE(phone, ''), role, created_at
		FROM users WHERE email = $1`, email)

	var user domain.User
	if err := row.Scan(&user.ID, &user.Email, &user.PasswordHash, &user.FullName, &user.Phone, &user.Role, &user.CreatedAt); err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return domain.User{}, ErrUserNotFound
		}
		return domain.User{}, err
	}
	return user, nil
}

func (repository *UserRepository) CreateRefreshToken(ctx context.Context, userID int64, tokenHash string, expiresAt time.Time) error {
	_, err := repository.pool.Exec(ctx, `
		INSERT INTO refresh_tokens (user_id, token_hash, expires_at)
		VALUES ($1, $2, $3)`,
		userID, tokenHash, expiresAt)
	return err
}

var ErrRefreshTokenNotFound = errors.New("refresh token not found")

func (repository *UserRepository) FindRefreshToken(ctx context.Context, tokenHash string) (int64, error) {
	var userID int64
	err := repository.pool.QueryRow(ctx, `
		SELECT user_id FROM refresh_tokens
		WHERE token_hash = $1
		  AND revoked_at IS NULL
		  AND expires_at > NOW()`,
		tokenHash).Scan(&userID)
	if errors.Is(err, pgx.ErrNoRows) {
		return 0, ErrRefreshTokenNotFound
	}
	return userID, err
}

func (repository *UserRepository) RevokeRefreshToken(ctx context.Context, tokenHash string) error {
	_, err := repository.pool.Exec(ctx, `
		UPDATE refresh_tokens
		SET revoked_at = NOW()
		WHERE token_hash = $1 AND revoked_at IS NULL`,
		tokenHash)
	return err
}

func (repository *UserRepository) FindByID(ctx context.Context, userID int64) (domain.User, error) {
	row := repository.pool.QueryRow(ctx, `
		SELECT id, email, password_hash, full_name, COALESCE(phone, ''), role, created_at
		FROM users WHERE id = $1`,
		userID)
	var user domain.User
	err := row.Scan(&user.ID, &user.Email, &user.PasswordHash, &user.FullName, &user.Phone, &user.Role, &user.CreatedAt)
	if errors.Is(err, pgx.ErrNoRows) {
		return domain.User{}, ErrUserNotFound
	}
	return user, err
}
