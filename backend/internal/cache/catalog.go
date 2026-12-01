package cache

import (
	"context"
	"os"
	"time"

	"github.com/redis/go-redis/v9"
)

type CatalogCache struct {
	client *redis.Client
}

func NewCatalogCache() *CatalogCache {
	redisURL := os.Getenv("REDIS_URL")
	if redisURL == "" {
		return &CatalogCache{}
	}
	options, err := redis.ParseURL(redisURL)
	if err != nil {
		return &CatalogCache{}
	}
	return &CatalogCache{client: redis.NewClient(options)}
}

func (cache *CatalogCache) Get(ctx context.Context, key string) ([]byte, error) {
	if cache.client == nil {
		return nil, redis.Nil
	}
	return cache.client.Get(ctx, "catalog:"+key).Bytes()
}

func (cache *CatalogCache) Set(ctx context.Context, key string, value []byte) error {
	if cache.client == nil {
		return nil
	}
	return cache.client.Set(ctx, "catalog:"+key, value, 30*time.Second).Err()
}

func (cache *CatalogCache) Delete(ctx context.Context) error {
	if cache.client == nil {
		return nil
	}
	var cursor uint64
	for {
		keys, nextCursor, err := cache.client.Scan(ctx, cursor, "catalog:*", 100).Result()
		if err != nil {
			return err
		}
		if len(keys) > 0 {
			if err := cache.client.Del(ctx, keys...).Err(); err != nil {
				return err
			}
		}
		cursor = nextCursor
		if cursor == 0 {
			return nil
		}
	}
}
