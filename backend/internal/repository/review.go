package repository

import (
	"context"
	"errors"

	"github.com/jackc/pgx/v5/pgconn"
	"github.com/jackc/pgx/v5/pgxpool"
)

var (
	ErrReviewNotAllowed = errors.New("review is available only for completed bookings")
	ErrReviewExists     = errors.New("review already exists for this booking")
)

type Review struct {
	ID        int64  `json:"id"`
	BookingID int64  `json:"bookingId"`
	CarID     int64  `json:"carId"`
	Rating    int    `json:"rating"`
	Comment   string `json:"comment"`
}

type ReviewRepository struct {
	pool *pgxpool.Pool
}

func NewReviewRepository(pool *pgxpool.Pool) *ReviewRepository {
	return &ReviewRepository{pool: pool}
}

func (repository *ReviewRepository) ListByCar(ctx context.Context, carID int64) ([]Review, error) {
	rows, err := repository.pool.Query(ctx, `
		SELECT id, booking_id, car_id, rating, COALESCE(comment, '')
		FROM reviews WHERE car_id = $1
		ORDER BY created_at DESC`, carID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	reviews := make([]Review, 0)
	for rows.Next() {
		var review Review
		if err := rows.Scan(&review.ID, &review.BookingID, &review.CarID, &review.Rating, &review.Comment); err != nil {
			return nil, err
		}
		reviews = append(reviews, review)
	}
	return reviews, rows.Err()
}

func (repository *ReviewRepository) Create(ctx context.Context, userID, bookingID int64, rating int, comment string) (Review, error) {
	if rating < 1 || rating > 5 {
		return Review{}, errors.New("rating must be between 1 and 5")
	}

	transaction, err := repository.pool.Begin(ctx)
	if err != nil {
		return Review{}, err
	}
	defer transaction.Rollback(ctx)

	var carID int64
	err = transaction.QueryRow(ctx, `
		SELECT car_id FROM bookings
		WHERE id = $1 AND user_id = $2 AND status = 'completed'`,
		bookingID, userID).Scan(&carID)
	if err != nil {
		return Review{}, ErrReviewNotAllowed
	}
	row := transaction.QueryRow(ctx, `
		INSERT INTO reviews (booking_id, user_id, car_id, rating, comment)
		VALUES ($1,$2,$3,$4,NULLIF($5,''))
		RETURNING id`,
		bookingID, userID, carID, rating, comment)
	var id int64
	if err := row.Scan(&id); err != nil {
		var pgErr *pgconn.PgError
		if errors.As(err, &pgErr) && pgErr.Code == "23505" {
			return Review{}, ErrReviewExists
		}
		return Review{}, err
	}
	if _, err := transaction.Exec(ctx, `
		UPDATE cars
		SET rating = ROUND(((rating * review_count) + $2) / (review_count + 1), 1),
		    review_count = review_count + 1,
		    updated_at = NOW()
		WHERE id = $1`, carID, rating); err != nil {
		return Review{}, err
	}
	if err := transaction.Commit(ctx); err != nil {
		return Review{}, err
	}
	return Review{ID: id, BookingID: bookingID, CarID: carID, Rating: rating, Comment: comment}, nil
}
