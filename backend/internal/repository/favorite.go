package repository

import (
	"context"

	"github.com/jackc/pgx/v5/pgxpool"
)

type FavoriteRepository struct {
	pool *pgxpool.Pool
}

func NewFavoriteRepository(pool *pgxpool.Pool) *FavoriteRepository {
	return &FavoriteRepository{pool: pool}
}

func (repository *FavoriteRepository) ListCarIDs(ctx context.Context, userID int64) ([]int64, error) {
	rows, err := repository.pool.Query(ctx, `
		SELECT car_id FROM favorites
		WHERE user_id = $1
		ORDER BY created_at DESC`, userID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	ids := make([]int64, 0)
	for rows.Next() {
		var id int64
		if err := rows.Scan(&id); err != nil {
			return nil, err
		}
		ids = append(ids, id)
	}
	return ids, rows.Err()
}

func (repository *FavoriteRepository) Add(ctx context.Context, userID, carID int64) error {
	_, err := repository.pool.Exec(ctx, `
		INSERT INTO favorites (user_id, car_id)
		VALUES ($1, $2)
		ON CONFLICT (user_id, car_id) DO NOTHING`,
		userID, carID)
	return err
}

func (repository *FavoriteRepository) Remove(ctx context.Context, userID, carID int64) error {
	_, err := repository.pool.Exec(ctx,
		`DELETE FROM favorites WHERE user_id = $1 AND car_id = $2`,
		userID, carID)
	return err
}
