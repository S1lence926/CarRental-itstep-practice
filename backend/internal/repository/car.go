package repository

import (
	"context"
	"encoding/json"
	"errors"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgconn"
	"github.com/jackc/pgx/v5/pgxpool"

	"carrental/backend/internal/domain"
)

var ErrCarInUse = errors.New("car has bookings and cannot be deleted")

type CarRepository struct {
	pool *pgxpool.Pool
}

func NewCarRepository(pool *pgxpool.Pool) *CarRepository {
	return &CarRepository{pool: pool}
}

type CarFilters struct {
	Query        string
	Brand        string
	CarClass     string
	Transmission string
	Seats        int
	MaxPrice     int64
}

func (repository *CarRepository) List(ctx context.Context, filters CarFilters) ([]domain.Car, error) {
	rows, err := repository.pool.Query(ctx, `
		SELECT id, brand, model, car_class, year, transmission, fuel, seats,
		       price_per_day, rating, review_count, available, COALESCE(description, ''),
		       images, features
		FROM cars
		WHERE ($1 = '' OR (brand || ' ' || model) ILIKE '%' || $1 || '%')
		  AND ($2 = '' OR brand = $2)
		  AND ($3 = '' OR car_class = $3)
		  AND ($4 = '' OR transmission = $4)
		  AND ($5 = 0 OR seats >= $5)
		  AND ($6 = 0 OR price_per_day <= $6)
		ORDER BY rating DESC, price_per_day ASC`,
		filters.Query, filters.Brand, filters.CarClass, filters.Transmission, filters.Seats, filters.MaxPrice)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	cars := make([]domain.Car, 0)
	for rows.Next() {
		var car domain.Car
		var imagesJSON, featuresJSON []byte
		if err := rows.Scan(
			&car.ID, &car.Brand, &car.Model, &car.CarClass, &car.Year,
			&car.Transmission, &car.Fuel, &car.Seats, &car.PricePerDay,
			&car.Rating, &car.ReviewCount, &car.Available, &car.Description,
			&imagesJSON, &featuresJSON,
		); err != nil {
			return nil, err
		}
		car.Images = []string{}
		car.Features = []string{}
		_ = json.Unmarshal(imagesJSON, &car.Images)
		_ = json.Unmarshal(featuresJSON, &car.Features)
		cars = append(cars, car)
	}
	return cars, rows.Err()
}

func (repository *CarRepository) Get(ctx context.Context, carID int64) (domain.Car, error) {
	row := repository.pool.QueryRow(ctx, `
		SELECT id, brand, model, car_class, year, transmission, fuel, seats,
		       price_per_day, rating, review_count, available, COALESCE(description, ''),
		       images, features
		FROM cars WHERE id = $1`, carID)
	var car domain.Car
	var imagesJSON, featuresJSON []byte
	err := row.Scan(
		&car.ID, &car.Brand, &car.Model, &car.CarClass, &car.Year,
		&car.Transmission, &car.Fuel, &car.Seats, &car.PricePerDay,
		&car.Rating, &car.ReviewCount, &car.Available, &car.Description,
		&imagesJSON, &featuresJSON,
	)
	if err != nil {
		return domain.Car{}, err
	}
	_ = json.Unmarshal(imagesJSON, &car.Images)
	_ = json.Unmarshal(featuresJSON, &car.Features)
	return car, nil
}

func (repository *CarRepository) Create(ctx context.Context, car domain.Car) (domain.Car, error) {
	imagesJSON, _ := json.Marshal(car.Images)
	featuresJSON, _ := json.Marshal(car.Features)
	row := repository.pool.QueryRow(ctx, `
		INSERT INTO cars
		(brand, model, car_class, year, transmission, fuel, seats, price_per_day,
		 rating, review_count, available, description, images, features)
		VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14)
		RETURNING id`, car.Brand, car.Model, car.CarClass, car.Year,
		car.Transmission, car.Fuel, car.Seats, car.PricePerDay,
		car.Rating, car.ReviewCount, car.Available, car.Description,
		imagesJSON, featuresJSON)
	if err := row.Scan(&car.ID); err != nil {
		return domain.Car{}, err
	}
	return car, nil
}

func (repository *CarRepository) Update(ctx context.Context, carID int64, car domain.Car) (domain.Car, error) {
	imagesJSON, _ := json.Marshal(car.Images)
	featuresJSON, _ := json.Marshal(car.Features)
	result, err := repository.pool.Exec(ctx, `
		UPDATE cars SET brand=$1, model=$2, car_class=$3, year=$4,
		 transmission=$5, fuel=$6, seats=$7, price_per_day=$8,
		 rating=$9, review_count=$10, available=$11, description=$12,
		 images=$13, features=$14, updated_at=NOW()
		WHERE id=$15`,
		car.Brand, car.Model, car.CarClass, car.Year, car.Transmission,
		car.Fuel, car.Seats, car.PricePerDay, car.Rating, car.ReviewCount,
		car.Available, car.Description, imagesJSON, featuresJSON, carID)
	if err != nil {
		return domain.Car{}, err
	}
	if result.RowsAffected() == 0 {
		return domain.Car{}, pgx.ErrNoRows
	}
	car.ID = carID
	return car, nil
}

func (repository *CarRepository) Delete(ctx context.Context, carID int64) error {
	result, err := repository.pool.Exec(ctx, `DELETE FROM cars WHERE id=$1`, carID)
	if err != nil {
		var pgErr *pgconn.PgError
		if errors.As(err, &pgErr) && pgErr.Code == "23503" {
			return ErrCarInUse
		}
		return err
	}
	if result.RowsAffected() == 0 {
		return pgx.ErrNoRows
	}
	return nil
}
