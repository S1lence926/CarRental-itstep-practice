# CarRental

Платформа аренды автомобилей: каталог с фильтрами, карточка автомобиля с
календарём занятости, бронирование с доп. опциями, личный кабинет, избранное,
отзывы и админ-панель.

Стек: **React 19 + TypeScript + Vite**, **Go + Gin**, **PostgreSQL**, **Redis**,
**Docker Compose**. Frontend работает с реальным API; демо-режим с локальными
данными включается только явно через `VITE_ENABLE_MOCKS=true`.

## Возможности

- Адаптивный каталог: поиск, фильтры по классу/марке/коробке/местам/цене,
  сортировка, пагинация и синхронизация фильтров с URL.
- Карточка автомобиля: галерея, характеристики, отзывы, календарь занятых дат
  и расчёт стоимости.
- Бронирование: проверка дат (не в прошлом, до 30 суток), защита от пересечения
  броней, доп. опции, серверный расчёт стоимости.
- Личный кабинет: список и отмена бронирований, отзыв после завершённой поездки.
- Избранное с оптимистичным обновлением.
- Админ-панель: реальная статистика, управление статусами броней, CRUD автомобилей.
- Auth: bcrypt, JWT access-токены (15 минут), ротация refresh-токенов, rate limit.
- Docker Compose для frontend, backend, PostgreSQL и Redis.
- CI: `gofmt`, `go vet`, `go test`, `go build`, `npm run lint`, `npm run build`.

## Демо-доступ

Seed-данные создают трёх пользователей:

| Роль | Email | Пароль |
|---|---|---|
| admin | `admin@carrental.kz` | `admin12345` |
| user | `alex@example.kz` | `demo12345` |
| user | `maya@example.kz` | `demo12345` |

Seed также создаёт 18 автомобилей и два бронирования (завершённое — для проверки
отзывов, и предстоящее). Даты считаются от `CURRENT_DATE`, поэтому seed не устаревает.

## Быстрый старт

### Docker Compose (рекомендуется)

```bash
cp .env.example .env
# задайте свой JWT_SECRET
docker compose up --build
```

| Сервис | Адрес |
|---|---|
| Frontend | `http://localhost:5173` |
| Backend | `http://localhost:8080` |
| PostgreSQL | `localhost:5432` |
| Redis | `localhost:6379` |

Frontend в контейнере проксирует `/api` на backend через nginx, поэтому
`VITE_API_URL` можно оставить пустым.

### Локально

Backend (нужен PostgreSQL с применёнными миграциями, см. ниже):

```bash
cd backend
go test ./...
go run ./cmd/api
```

Frontend:

```bash
cd car-rental
npm ci
npm run dev
```

Vite проксирует `/api` на `http://localhost:8080`, поэтому `.env` для разработки
не обязателен. Для демо без backend создайте `car-rental/.env.local`:

```dotenv
VITE_ENABLE_MOCKS=true
```

## База данных

```bash
psql -U postgres -d postgres -c "CREATE ROLE carrental LOGIN PASSWORD 'carrental_dev';"
psql -U postgres -d postgres -c "CREATE DATABASE carrental OWNER carrental;"
psql -U carrental -d carrental -f backend/migrations/001_initial.sql
psql -U carrental -d carrental -f backend/migrations/002_auth_refresh.sql
psql -U carrental -d carrental -f backend/migrations/003_seed.sql
```

`DATABASE_URL` по умолчанию:
`postgres://carrental:carrental_dev@localhost:5432/carrental?sslmode=disable`.

Docker Compose применяет миграции автоматически при первом создании тома
`postgres_data`.

## Переменные окружения

| Переменная | Назначение | По умолчанию |
|---|---|---|
| `DATABASE_URL` | Подключение к PostgreSQL | локальная БД `carrental` |
| `REDIS_URL` | Redis для rate limit | Redis не используется, если пусто |
| `JWT_SECRET` | Подпись JWT | dev-secret (в production обязателен уникальный ≥ 32 символов) |
| `APP_ENV` | `development` / `production` | `development` |
| `CORS_ORIGIN` | Разрешённые origin через запятую | `http://localhost:5173` |
| `HTTP_ADDR` | Адрес API | `:8080` |
| `VITE_API_URL` | Базовый URL API | пусто (same-origin / proxy) |
| `VITE_ENABLE_MOCKS` | Демо-данные без backend | `false` |

В production (`APP_ENV=production`) приложение не стартует с пустым, коротким
или дефолтным `JWT_SECRET`.

## Архитектура

```mermaid
flowchart LR
    Browser[React + TypeScript] -->|HTTP / JSON| Gin[Go + Gin API]
    Gin --> Auth[Auth service]
    Gin --> Booking[Booking service]
    Gin --> Cars[Cars service]
    Auth --> PG[(PostgreSQL)]
    Booking --> PG
    Cars --> PG
    Gin --> Redis[(Redis)]
```

Backend: `handler -> service -> repository -> PostgreSQL`.

```text
car-rental/
  src/components/   # карточки, формы, навигация
  src/pages/        # страницы приложения
  src/services/     # API-клиент и обработка ошибок
  src/stores/       # Zustand auth-store
  src/types/        # доменные типы
  src/utils/        # даты и форматирование
backend/
  cmd/api/          # точка входа
  internal/domain/  # модели
  internal/http/    # handlers, middleware, DTO
  internal/repository/
  internal/service/
  migrations/       # схема и seed
  docs/openapi.yaml # OpenAPI 3.0
```

## Деплой в Render

В корне репозитория находится `render.yaml` для Render Blueprint. В Render
создайте Blueprint из этого репозитория: конфигурация собирает API из
`backend/Dockerfile`, публикует frontend как Static Site и создаёт PostgreSQL.
Миграции и начальные данные применяются backend автоматически при запуске.

Корневой `Dockerfile` также позволяет Render собрать API, если Docker-сервис
настроен на корень репозитория; он не разворачивает frontend и базу данных.
Для полного стека используйте Blueprint. Фронтенд получает адрес API из
Render, а API разрешает запросы с домена фронтенда.

В Blueprint для CORS задано `*`, так как у frontend и API разные адреса Render.
Для production замените его в `render.yaml` на точный адрес frontend.

## API

Полная спецификация: [backend/docs/openapi.yaml](backend/docs/openapi.yaml).

Основные маршруты:

| Метод | Путь | Описание |
|---|---|---|
| GET | `/health` | Проверка API и PostgreSQL |
| POST | `/api/v1/auth/register` | Регистрация (сразу возвращает сессию) |
| POST | `/api/v1/auth/login` | Вход |
| POST | `/api/v1/auth/refresh` | Ротация refresh-токена |
| POST | `/api/v1/auth/logout` | Отзыв refresh-токена |
| GET | `/api/v1/cars` | Каталог с фильтрами |
| GET | `/api/v1/cars/:id` | Карточка автомобиля |
| GET | `/api/v1/cars/:id/availability` | Занятые даты |
| GET | `/api/v1/cars/:id/reviews` | Отзывы |
| GET/POST | `/api/v1/bookings` | Свои брони / создать бронь |
| PATCH | `/api/v1/bookings/:id/cancel` | Отменить бронь |
| GET | `/api/v1/favorites` | Избранные ID |
| POST/DELETE | `/api/v1/favorites/:carId` | Добавить/удалить избранное |
| POST | `/api/v1/reviews` | Отзыв о завершённой поездке |
| GET | `/api/v1/admin/stats` | Статистика |
| GET | `/api/v1/admin/bookings` | Все брони |
| PATCH | `/api/v1/admin/bookings/:id/status` | Сменить статус |
| POST/PUT/DELETE | `/api/v1/admin/cars...` | CRUD автомобилей |

## Проверки

```bash
cd backend
gofmt -l .
go vet ./...
go test ./...

cd ../car-rental
npm run lint
npm run build
```

## Безопасность

- Пароли хранятся только в bcrypt-хешах.
- Refresh-токены хранятся как SHA-256 хеши и ротируются при обновлении.
- SQL-запросы параметризованы (pgx); пересечения броней защищены транзакцией и
  advisory-lock.
- Валидация входных данных на уровне Gin DTO и ограничений PostgreSQL.
- Ограничение размера тела запроса, таймауты HTTP-сервера, CORS allow-list.
- Rate limit на auth-эндпоинты (Redis), неудачные попытки не сбрасываются
  успешным входом.
