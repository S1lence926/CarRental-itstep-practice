# CarRental Frontend

React 19 + TypeScript + Vite. Работает с Go API; демо-режим с локальными
данными включается только через `VITE_ENABLE_MOCKS=true`.

## Запуск

```bash
npm ci
npm run dev
```

Vite проксирует `/api` на `http://localhost:8080`. Если backend недоступен,
приложение покажет ошибку, а не подменит данные молча.

## Демо без backend

Создайте `.env.local`:

```dotenv
VITE_ENABLE_MOCKS=true
```

В этом режиме каталог, бронирования и избранное хранятся локально в браузере.
Авторизация, админка и отзывы требуют реального API.

## Переменные

| Переменная | По умолчанию | Описание |
|---|---|---|
| `VITE_API_URL` | пусто | Базовый URL API; пусто = same-origin / Vite proxy |
| `VITE_ENABLE_MOCKS` | `false` | Локальные демо-данные при ошибках API |

## Скрипты

```bash
npm run dev      # dev-сервер
npm run lint     # oxlint
npm run build    # tsc -b && vite build
npm run preview  # preview production-сборки
```

## Структура

```text
src/components/  # Header, CarCard, формы, маршрутные guard'ы
src/pages/       # Home, Cars, CarDetails, Booking, MyBookings, Favorites, Admin, Auth
src/services/    # api.ts: fetch, refresh 401, ApiRequestError, mock-режим
src/stores/      # Zustand auth-store с persist
src/types/       # доменные типы
src/utils/       # форматирование дат и денег
```
