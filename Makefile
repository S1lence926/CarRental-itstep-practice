.PHONY: dev build test backend frontend

dev:
	docker compose up --build

build:
	docker compose build

test:
	cd backend && go test ./...

backend:
	docker compose up --build backend postgres redis

frontend:
	cd car-rental && npm run dev
