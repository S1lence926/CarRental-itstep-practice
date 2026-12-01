# CarRental

Платформа аренды автомобилей для поиска, бронирования и управления арендой.

## Статус проекта

Реализованы production-ориентированный frontend MVP, Go/Gin API foundation,
PostgreSQL-схема и Docker-инфраструктура. Backend и frontend могут работать
отдельно; при недоступном API frontend сохраняет локальный mock fallback.

## Возможности

- Адаптивный каталог автомобилей.
- Поиск и фильтры с синхронизацией в URL.
- Цена, рейтинг, характеристики и доступность.
- Галерея и калькулятор аренды.
- Дополнительные опции бронирования.
- Локальное сохранение mock-бронирований.
- JWT access/refresh foundation и bcrypt.
- PostgreSQL-схема, миграции и seed 18 автомобилей.
- Проверка пересечения дат и advisory-lock транзакция.
- Docker Compose для frontend, backend, PostgreSQL и Redis.

## Скриншоты

> Места для скриншотов:
>
> - `![Главная](docs/screenshots/home.png)`
> - `![Каталог](docs/screenshots/catalog.png)`
> - `![Карточка автомобиля](docs/screenshots/car-details.png)`
> - `![Бронирование](docs/screenshots/booking.png)`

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

## Backend-архитектура

```text
handler -> service -> repository -> PostgreSQL
```

- `handler`: HTTP DTO и ответы.
- `service`: расчёт цены, пересечение дат и auth-утилиты.
- `repository`: параметризованные pgx-запросы.
- `middleware`: CORS, recovery и структурированный лог HTTP-запроса.

## ER-диаграмма

```mermaid
erDiagram
    USERS ||--o{ BOOKINGS : creates
    USERS ||--o{ FAVORITES : saves
    USERS ||--o{ REVIEWS : writes
    USERS ||--o{ REFRESH_TOKENS : owns
    CARS ||--o{ BOOKINGS : has
    CARS ||--o{ FAVORITES : saved_as
    CARS ||--o{ REVIEWS : receives
    BOOKINGS ||--o| REVIEWS : has

    USERS {
        bigint id PK
        varchar email UK
        text password_hash
        varchar role
    }
    CARS {
        bigint id PK
        varchar brand
        varchar model
        bigint price_per_day
        boolean available
    }
    BOOKINGS {
        bigint id PK
        bigint car_id FK
        bigint user_id FK
        date start_date
        date end_date
        varchar status
    }
```

## Структура репозитория

```text
car-rental/
  src/components/
  src/pages/
  src/services/
  src/types/
  src/hooks/
backend/
  cmd/api/
  internal/domain/
  internal/http/
  internal/repository/
  internal/service/
  migrations/
  docs/openapi.yaml
docker-compose.yml
Makefile
.env.example
```

## Локальный запуск frontend

```bash
cd car-rental
npm install
npm run dev
```

Frontend доступен по адресу `http://localhost:5173`.

## Локальный запуск backend

Требуются Go и PostgreSQL:

По умолчанию backend подключается к
`postgres://carrental:carrental_dev@localhost:5432/carrental?sslmode=disable`.
Для первого запуска создайте роль и базу данных (если их ещё нет), затем
примените миграции из каталога `backend`:

```bash
psql -U postgres -d postgres -c "CREATE ROLE carrental LOGIN PASSWORD 'carrental_dev';"
psql -U postgres -d postgres -c "CREATE DATABASE carrental OWNER carrental;"
psql -U carrental -d carrental -f migrations/001_initial.sql
psql -U carrental -d carrental -f migrations/002_auth_refresh.sql
psql -U carrental -d carrental -f migrations/003_seed.sql
```

Если параметры подключения отличаются, задайте `DATABASE_URL`. Для запросов,
требующих JWT, можно задать собственный `JWT_SECRET`; локально без него
используется секрет для разработки.

```bash
cd backend
go test ./...
go run ./cmd/api
```

Health endpoint:

```text
GET http://localhost:8080/health
```

## Docker Compose

```bash
cp .env.example .env
docker compose up --build
```

Сервисы:

| Сервис | Адрес |
|---|---|
| Frontend | `http://localhost:5173` |
| Backend | `http://localhost:8080` |
| PostgreSQL | `localhost:5432` |
| Redis | `localhost:6379` |

Docker в текущем рабочем окружении не установлен, поэтому Compose не запускался локально.

## API

OpenAPI-спецификация: [backend/docs/openapi.yaml](backend/docs/openapi.yaml).

Основные routes:

| Метод | Маршрут | Назначение |
|---|---|---|
| GET | `/health` | Состояние API |
| POST | `/api/v1/auth/register` | Регистрация |
| POST | `/api/v1/auth/login` | Вход |
| GET | `/api/v1/cars` | Фильтрация и список автомобилей |
| POST | `/api/v1/bookings` | Создание бронирования |

## Тесты

```bash
cd backend
go test ./...
```

Frontend:

```bash
cd car-rental
npm run lint
npm run build
```

## Безопасность

- Пароли хешируются с bcrypt.
- Refresh-токены сохраняются только в виде SHA-256 хеша.
- JWT access-токены подписываются секретом из окружения.
- SQL-запросы используют параметры pgx.
- Валидация входных данных выполняется Gin DTO и SQL constraints.
- Секреты не записываются в репозиторий.
