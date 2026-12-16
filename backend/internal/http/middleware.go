package http

import (
	"net/http"
	"os"
	"strconv"
	"strings"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/redis/go-redis/v9"

	"carrental/backend/internal/domain"
	"carrental/backend/internal/service"
)

func CorsMiddleware(origins string) gin.HandlerFunc {
	allowed := make(map[string]struct{})
	allowAll := false
	for _, origin := range strings.Split(origins, ",") {
		origin = strings.TrimSpace(origin)
		if origin == "*" {
			allowAll = true
		}
		if origin != "" {
			allowed[origin] = struct{}{}
		}
	}

	return func(c *gin.Context) {
		origin := c.GetHeader("Origin")
		c.Header("Vary", "Origin")
		if allowAll {
			c.Header("Access-Control-Allow-Origin", "*")
		} else if _, ok := allowed[origin]; ok {
			c.Header("Access-Control-Allow-Origin", origin)
		}
		c.Header("Access-Control-Allow-Headers", "Accept, Authorization, Content-Type, Origin")
		c.Header("Access-Control-Allow-Methods", "GET, POST, PUT, PATCH, DELETE, OPTIONS")
		c.Header("Access-Control-Max-Age", "600")
		if c.Request.Method == http.MethodOptions {
			c.AbortWithStatus(http.StatusNoContent)
			return
		}
		c.Next()
	}
}

func BodyLimitMiddleware(limit int64) gin.HandlerFunc {
	return func(c *gin.Context) {
		if c.Request.Body != nil {
			c.Request.Body = http.MaxBytesReader(c.Writer, c.Request.Body, limit)
		}
		c.Next()
	}
}

func LoggerMiddleware() gin.HandlerFunc {
	return gin.LoggerWithFormatter(func(param gin.LogFormatterParams) string {
		return param.TimeStamp.Format("2006-01-02T15:04:05Z07:00") +
			" method=" + param.Method +
			" path=" + param.Path +
			" status=" + strconv.Itoa(param.StatusCode) +
			" latency=" + param.Latency.String() + "\n"
	})
}

const currentUserKey = "currentUser"

func AuthMiddleware() gin.HandlerFunc {
	return func(c *gin.Context) {
		header := c.GetHeader("Authorization")
		if !strings.HasPrefix(header, "Bearer ") {
			c.AbortWithStatusJSON(http.StatusUnauthorized, ErrorResponse{
				Error: "authorization header is required",
				Code:  "UNAUTHORIZED",
			})
			return
		}
		user, err := service.ParseAccessToken(strings.TrimPrefix(header, "Bearer "))
		if err != nil {
			c.AbortWithStatusJSON(http.StatusUnauthorized, ErrorResponse{
				Error: "invalid or expired access token",
				Code:  "UNAUTHORIZED",
			})
			return
		}
		c.Set(currentUserKey, user)
		c.Next()
	}
}

func AdminMiddleware() gin.HandlerFunc {
	return func(c *gin.Context) {
		value, exists := c.Get(currentUserKey)
		user, ok := value.(domain.User)
		if !exists || !ok || user.Role != domain.UserRoleAdmin {
			c.AbortWithStatusJSON(http.StatusForbidden, ErrorResponse{
				Error: "administrator role is required",
				Code:  "FORBIDDEN",
			})
			return
		}
		c.Next()
	}
}

func AuthRateLimitMiddleware() gin.HandlerFunc {
	redisURL := os.Getenv("REDIS_URL")
	var client *redis.Client
	if redisURL != "" {
		options, err := redis.ParseURL(redisURL)
		if err == nil {
			client = redis.NewClient(options)
		}
	}

	const maxAuthAttempts = 10

	return func(c *gin.Context) {
		if client == nil {
			c.Next()
			return
		}
		key := "auth-rate:" + c.ClientIP()
		ctx := c.Request.Context()
		count, err := client.Incr(ctx, key).Result()
		if err != nil {
			c.Next()
			return
		}
		if count == 1 {
			client.Expire(ctx, key, 10*time.Minute)
		}
		if count > maxAuthAttempts {
			c.Header("Retry-After", "600")
			c.AbortWithStatusJSON(http.StatusTooManyRequests, ErrorResponse{
				Error: "too many authentication attempts",
				Code:  "RATE_LIMITED",
			})
			return
		}
		c.Next()
		// Successful sign-in/refresh should not consume the failure budget.
		if c.Writer.Status() < http.StatusBadRequest {
			client.Del(ctx, key)
		}
	}
}
