package repository

import (
	"context"
	"encoding/json"
	"errors"
	"sort"
	"time"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"

	"carrental/backend/internal/domain"
)

var (
	ErrBookingOverlap  = errors.New("car is already booked for selected dates")
	ErrBookingNotFound = errors.New("booking not found")
)

type BookingRepository struct {
	pool *pgxpool.Pool
}

func NewBookingRepository(pool *pgxpool.Pool) *BookingRepository {
	return &BookingRepository{pool: pool}
}

func (repository *BookingRepository) GetCarForBooking(ctx context.Context, carID int64) (price int64, available bool, err error) {
	err = repository.pool.QueryRow(ctx, `SELECT price_per_day, available FROM cars WHERE id = $1`, carID).Scan(&price, &available)
	return price, available, err
}

func (repository *BookingRepository) ListByUser(ctx context.Context, userID int64) ([]domain.Booking, error) {
	rows, err := repository.pool.Query(ctx, `
		SELECT b.id, b.car_id, COALESCE(c.brand || ' ' || c.model, ''),
		       COALESCE(b.user_id, 0), b.start_date, b.end_date, b.total, b.status, b.extras
		FROM bookings b
		LEFT JOIN cars c ON c.id = b.car_id
		WHERE b.user_id = $1
		ORDER BY b.created_at DESC`, userID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	return scanBookings(rows)
}

func (repository *BookingRepository) ListAll(ctx context.Context) ([]domain.Booking, error) {
	rows, err := repository.pool.Query(ctx, `
		SELECT b.id, b.car_id, COALESCE(c.brand || ' ' || c.model, ''),
		       COALESCE(b.user_id, 0), b.start_date, b.end_date, b.total, b.status, b.extras
		FROM bookings b
		LEFT JOIN cars c ON c.id = b.car_id
		ORDER BY b.created_at DESC`)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	return scanBookings(rows)
}

func scanBookings(rows pgx.Rows) ([]domain.Booking, error) {
	bookings := make([]domain.Booking, 0)
	for rows.Next() {
		var booking domain.Booking
		var extras []byte
		if err := rows.Scan(
			&booking.ID, &booking.CarID, &booking.CarName,
			&booking.UserID, &booking.StartDate, &booking.EndDate,
			&booking.Total, &booking.Status, &extras,
		); err != nil {
			return nil, err
		}
		_ = json.Unmarshal(extras, &booking.Extras)
		bookings = append(bookings, booking)
	}
	return bookings, rows.Err()
}

func (repository *BookingRepository) CancelForUser(ctx context.Context, bookingID, userID int64) error {
	result, err := repository.pool.Exec(ctx, `
		UPDATE bookings
		SET status = 'cancelled', updated_at = NOW()
		WHERE id = $1 AND user_id = $2
		  AND status IN ('pending', 'confirmed')`,
		bookingID, userID)
	if err != nil {
		return err
	}
	if result.RowsAffected() == 0 {
		return ErrBookingNotFound
	}
	return nil
}

func (repository *BookingRepository) UpdateStatus(ctx context.Context, bookingID int64, status domain.BookingStatus) error {
	if !status.IsValid() {
		return errors.New("invalid booking status")
	}
	result, err := repository.pool.Exec(ctx, `
		UPDATE bookings SET status = $2, updated_at = NOW() WHERE id = $1`,
		bookingID, status)
	if err != nil {
		return err
	}
	if result.RowsAffected() == 0 {
		return ErrBookingNotFound
	}
	return nil
}

// ListBookedDates returns every occupied calendar date for a car in the
// requested window. It powers the date picker on the car details page.
func (repository *BookingRepository) ListBookedDates(ctx context.Context, carID int64, from, to time.Time) ([]string, error) {
	rows, err := repository.pool.Query(ctx, `
		SELECT start_date, end_date
		FROM bookings
		WHERE car_id = $1
		  AND status IN ('pending', 'confirmed', 'active')
		  AND daterange(start_date, end_date, '[]') && daterange($2::date, $3::date, '[]')`,
		carID, from, to)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	dates := make(map[string]struct{})
	for rows.Next() {
		var start, end time.Time
		if err := rows.Scan(&start, &end); err != nil {
			return nil, err
		}
		if start.Before(from) {
			start = from
		}
		if end.After(to) {
			end = to
		}
		for day := start; !day.After(end); day = day.AddDate(0, 0, 1) {
			dates[day.Format("2006-01-02")] = struct{}{}
		}
	}
	if err := rows.Err(); err != nil {
		return nil, err
	}

	result := make([]string, 0, len(dates))
	for date := range dates {
		result = append(result, date)
	}
	sort.Strings(result)
	return result, nil
}

func (repository *BookingRepository) Create(ctx context.Context, input domain.BookingInput, total int64) (domain.Booking, error) {
	transaction, err := repository.pool.Begin(ctx)
	if err != nil {
		return domain.Booking{}, err
	}
	defer transaction.Rollback(ctx)

	if _, err := transaction.Exec(ctx, "SELECT pg_advisory_xact_lock($1)", input.CarID); err != nil {
		return domain.Booking{}, err
	}

	var count int
	err = transaction.QueryRow(ctx, `
		SELECT COUNT(*) FROM bookings
		WHERE car_id = $1
		  AND status IN ('pending', 'confirmed', 'active')
		  AND daterange(start_date, end_date, '[]') && daterange($2::date, $3::date, '[]')`,
		input.CarID, input.StartDate, input.EndDate).Scan(&count)
	if err != nil {
		return domain.Booking{}, err
	}
	if count > 0 {
		return domain.Booking{}, ErrBookingOverlap
	}

	extrasJSON, err := json.Marshal(input.Extras)
	if err != nil {
		return domain.Booking{}, err
	}
	row := transaction.QueryRow(ctx, `
		INSERT INTO bookings (car_id, user_id, start_date, end_date, total, status, extras)
		VALUES ($1, NULLIF($2, 0), $3, $4, $5, 'pending', $6)
		RETURNING id, car_id, (SELECT brand || ' ' || model FROM cars WHERE id = $1),
		          COALESCE(user_id, 0), start_date, end_date, total, status, extras`,
		input.CarID, input.UserID, input.StartDate, input.EndDate, total, extrasJSON)

	var booking domain.Booking
	var extrasJSONFromDB []byte
	if err := row.Scan(
		&booking.ID, &booking.CarID, &booking.CarName,
		&booking.UserID, &booking.StartDate, &booking.EndDate,
		&booking.Total, &booking.Status, &extrasJSONFromDB,
	); err != nil {
		return domain.Booking{}, err
	}
	if err := json.Unmarshal(extrasJSONFromDB, &booking.Extras); err != nil {
		return domain.Booking{}, err
	}
	if err := transaction.Commit(ctx); err != nil {
		return domain.Booking{}, err
	}
	return booking, nil
}
