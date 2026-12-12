.PHONY: setup dev dev-api dev-web demo demo-api demo-historial fakes mocks ingest types contract check check-api check-web

setup:
	cd apps/api && uv sync
	cd apps/web && pnpm i

dev:
	$(MAKE) -j2 dev-api dev-web

dev-api:
	cd apps/api && uv run uvicorn vida.main:app --reload --port 8000

dev-web:
	cd apps/web && pnpm dev

# Demo (A12, docs/24): historial aparte con las tres conversaciones de la demo
demo:
	$(MAKE) -j2 demo-api dev-web

demo-api:
	cd apps/api && SQLITE_PATH=../../data/vida_demo.sqlite TMP_DIR=../../data/demo_tmp uv run uvicorn vida.main:app --port 8000

demo-historial:
	cd apps/api && uv run python ../../data/scripts/crear_demo.py

fakes:
	cd apps/api && USE_FAKES=true uv run uvicorn vida.main:app --reload --port 8000

mocks:
	cd apps/web && VITE_USE_MOCKS=true pnpm dev

ingest:
	cd apps/api && uv run vida-ingest todo

types:
	cd apps/web && pnpm openapi-typescript ../../packages/contracts/openapi.yaml -o src/api/schema.d.ts

contract:
	cd apps/api && uv run python ../../packages/contracts/scripts/validar_fixtures.py ../../packages/contracts

check-api:
	cd apps/api && uv run ruff check . && uv run ruff format --check . && uv run mypy --strict src/vida/domain src/vida/application

check-web:
	cd apps/web && pnpm tsc --noEmit && pnpm eslint .

check: contract check-api check-web
