package repository

import (
	"context"
	"errors"

	"github.com/jackc/pgx/v5/pgxpool"
)

var ErrReviewNotAllowed = errors.New("review is available only for completed bookings")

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
	var carID int64
	err := repository.pool.QueryRow(ctx, `
		SELECT car_id FROM bookings
		WHERE id = $1 AND user_id = $2 AND status = 'completed'`,
		bookingID, userID).Scan(&carID)
	if err != nil {
		return Review{}, ErrReviewNotAllowed
	}
	row := repository.pool.QueryRow(ctx, `
		INSERT INTO reviews (booking_id, user_id, car_id, rating, comment)
		VALUES ($1,$2,$3,$4,NULLIF($5,''))
		RETURNING id`,
		bookingID, userID, carID, rating, comment)
	var id int64
	if err := row.Scan(&id); err != nil {
		return Review{}, err
	}
	return Review{ID: id, BookingID: bookingID, CarID: carID, Rating: rating, Comment: comment}, nil
}
