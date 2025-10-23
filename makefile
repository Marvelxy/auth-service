.PHONY: Check deps test docker-build docker-up migrate

check-deps:
	@echo "Checking system dependencies..."
	@command -v node >/dev/null 2>&1 || { \
		echo "Node.js not found. Please install Node.js: https://nodejs.org/"; exit 1; \
	}
	@command -v docker >/dev/null 2>&1 || { \
		echo "Docker not found. Please install Docker: https://www.docker.com/get-started"; exit 1; \
	}
	@echo "All system dependencies are installed."
	@echo "Run 'make docker-up' to build and run the container."
	@echo "Run 'make test' to run tests."

test:
	docker-compose --profile test up --build --abort-on-container-exit
	docker-compose --profile test down

migrate:
	docker-compose exec app node src/models/init-db.js

docker-build:
	docker-compose --profile default --build

docker-up:
	docker-compose --profile default up --build
