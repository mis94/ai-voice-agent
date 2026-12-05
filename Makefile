.PHONY: setup db-up db-down migrate api agent web test lint

setup:
	uv sync
	@if [ -f web/package.json ]; then cd web && npm install; fi
	@test -f .env || cp .env.example .env

db-up:
	podman compose up -d --wait db

db-down:
	podman compose down

migrate:
	uv run alembic upgrade head

api:
	uv run uvicorn voice_agent.api.main:app --reload --port 8000

agent:
	uv run python -m voice_agent.agent.worker dev

web:
	cd web && npm run dev

test:
	uv run pytest
	@if [ -f web/package.json ]; then cd web && npm test; fi

lint:
	uv run ruff check .
	uv run ruff format --check .
	@if [ -f web/package.json ]; then cd web && npm run lint; fi
