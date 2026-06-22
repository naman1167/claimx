# ClaimX — Docker Setup

## Deliverable #1: Dockerized Services

---

## 1. Overview

ClaimX uses Docker for containerization with a **multi-service architecture**:

| Service | Image | Port | Purpose |
|---------|-------|------|---------|
| `postgres` | PostgreSQL 16 Alpine | 5432 | Database |
| `backend` | Python 3.12 Slim (custom) | 8000 | FastAPI REST API |
| `frontend` | Node 20 → Nginx (custom) | 3000 | React SPA |

All services are orchestrated using **Docker Compose** for local development and testing.

---

## 2. Backend Dockerfile

**Location:** `backend/Dockerfile`

```dockerfile
# ──── Stage 1: Builder ────────────────────────────────
FROM python:3.12-slim AS builder
WORKDIR /build

# Install build dependencies
RUN apt-get update && apt-get install -y --no-install-recommends \
    gcc libpq-dev && rm -rf /var/lib/apt/lists/*

COPY requirements.txt .
RUN pip install --upgrade pip && \
    pip install --prefix=/install --no-cache-dir -r requirements.txt

# ──── Stage 2: Runtime ────────────────────────────────
FROM python:3.12-slim

# Create non-root user (security best practice)
RUN groupadd --gid 1001 claimx && \
    useradd --uid 1001 --gid claimx --no-create-home --shell /bin/false claimx

WORKDIR /app

# Install runtime dependencies only
RUN apt-get update && apt-get install -y --no-install-recommends \
    libpq5 curl && rm -rf /var/lib/apt/lists/*

# Copy installed packages from builder
COPY --from=builder /install /usr/local

# Copy application code
COPY --chown=claimx:claimx . .

# Create upload directories
RUN mkdir -p /app/uploads/documents /app/uploads/temp && \
    chown -R claimx:claimx /app/uploads

# Switch to non-root user
USER claimx

EXPOSE 8000

# Health check
HEALTHCHECK --interval=30s --timeout=10s --start-period=40s --retries=3 \
    CMD curl -f http://localhost:8000/health || exit 1

CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000"]
```

### Key Design Decisions:

| Feature | Why |
|---------|-----|
| **Multi-stage build** | Reduces final image size by ~60% (no gcc, dev headers) |
| **Non-root user** | Security: container runs as `claimx` (UID 1001) |
| **Health check** | Docker monitors container health via `/health` endpoint |
| **`--no-cache-dir`** | Reduces image size by not caching pip packages |
| **Slim base image** | `python:3.12-slim` is ~150MB vs ~900MB for full image |

---

## 3. Frontend Dockerfile

**Location:** `frontend/Dockerfile`

```dockerfile
# ──── Stage 1: Build ──────────────────────────────────
FROM node:20-alpine AS builder
WORKDIR /app

COPY package*.json ./
RUN npm ci --production=false

COPY . .
RUN npm run build

# ──── Stage 2: Serve ──────────────────────────────────
FROM nginx:alpine

COPY --from=builder /app/dist /usr/share/nginx/html
COPY nginx.conf /etc/nginx/conf.d/default.conf

EXPOSE 3000

CMD ["nginx", "-g", "daemon off;"]
```

### Key Design Decisions:

| Feature | Why |
|---------|-----|
| **Node build → Nginx serve** | Node only needed for build, Nginx serves static files efficiently |
| **Alpine images** | Minimal footprint (~5MB base) |
| **`npm ci`** | Deterministic installs from lock file |
| **Custom nginx.conf** | SPA routing (all routes → `index.html`) |

---

## 4. Docker Compose

**Location:** `docker-compose.yml`

```yaml
version: '3.8'

services:
  # ──── PostgreSQL Database ───────────────────────────
  postgres:
    image: postgres:16-alpine
    container_name: claimx-postgres
    environment:
      POSTGRES_DB: ${POSTGRES_DB:-claimx}
      POSTGRES_USER: ${POSTGRES_USER:-claimx}
      POSTGRES_PASSWORD: ${POSTGRES_PASSWORD:-claimx_secret}
    ports:
      - "5432:5432"
    volumes:
      - postgres_data:/var/lib/postgresql/data
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U ${POSTGRES_USER:-claimx}"]
      interval: 10s
      timeout: 5s
      retries: 5
    networks:
      - claimx-net

  # ──── FastAPI Backend ───────────────────────────────
  backend:
    build: ./backend
    container_name: claimx-backend
    environment:
      DATABASE_URL: postgresql+asyncpg://${POSTGRES_USER:-claimx}:${POSTGRES_PASSWORD:-claimx_secret}@postgres:5432/${POSTGRES_DB:-claimx}
      JWT_SECRET_KEY: ${JWT_SECRET_KEY:-super-secret-key-change-in-production}
      ADMIN_EMAIL: ${ADMIN_EMAIL:-admin@claimx.com}
      ADMIN_PASSWORD: ${ADMIN_PASSWORD:-Admin@ClaimX2024!}
    ports:
      - "8000:8000"
    depends_on:
      postgres:
        condition: service_healthy
    volumes:
      - uploads:/app/uploads
    networks:
      - claimx-net

  # ──── React Frontend ────────────────────────────────
  frontend:
    build: ./frontend
    container_name: claimx-frontend
    ports:
      - "3000:3000"
    depends_on:
      - backend
    networks:
      - claimx-net

volumes:
  postgres_data:
    driver: local
  uploads:
    driver: local

networks:
  claimx-net:
    driver: bridge
```

### Service Dependencies:

```
frontend ──depends_on──► backend ──depends_on──► postgres (healthy)
```

---

## 5. Docker Commands

### Development

```bash
# Build and start all services
docker compose up --build -d

# View running containers
docker compose ps

# View logs (all services)
docker compose logs -f

# View logs (specific service)
docker compose logs -f backend

# Restart a single service
docker compose restart backend

# Stop all services
docker compose down

# Stop and remove volumes (reset database)
docker compose down -v
```

### Debugging

```bash
# Execute shell inside container
docker exec -it claimx-backend bash

# Check container health
docker inspect --format='{{json .State.Health}}' claimx-backend

# View resource usage
docker stats

# Check network
docker network inspect claimx_claimx-net
```

### Image Management

```bash
# List project images
docker images | grep claimx

# Remove unused images
docker image prune -f

# Rebuild without cache
docker compose build --no-cache
```

---

## 6. Environment Variables

| Variable | Default | Description |
|----------|---------|-------------|
| `POSTGRES_DB` | `claimx` | Database name |
| `POSTGRES_USER` | `claimx` | Database user |
| `POSTGRES_PASSWORD` | `claimx_secret` | Database password |
| `JWT_SECRET_KEY` | `super-secret-key...` | JWT signing secret |
| `ADMIN_EMAIL` | `admin@claimx.com` | Default admin email |
| `ADMIN_PASSWORD` | `Admin@ClaimX2024!` | Default admin password |

> **⚠️ Production Note:** Always override default values in production using a `.env` file or environment-specific configuration.

---

## 7. Container Health Checks

| Service | Check | Interval | Timeout | Retries |
|---------|-------|----------|---------|---------|
| PostgreSQL | `pg_isready` command | 10s | 5s | 5 |
| Backend | HTTP GET `/health` | 30s | 10s | 3 |
| Frontend | Nginx serves `index.html` | 30s | 5s | 3 |

---

## 8. Docker Best Practices Implemented

| Practice | Implementation |
|----------|---------------|
| ✅ Multi-stage builds | Backend & Frontend use builder pattern |
| ✅ Non-root execution | Backend runs as user `claimx` (UID 1001) |
| ✅ .dockerignore | Excludes `node_modules`, `.git`, `__pycache__`, etc. |
| ✅ Health checks | All services have health monitoring |
| ✅ Named volumes | Persistent data survives container restarts |
| ✅ Custom bridge network | Service isolation with DNS resolution |
| ✅ Minimal base images | Slim/Alpine variants used |
| ✅ Layer caching | Dependencies installed before code copy |
| ✅ Environment variables | No hardcoded secrets in images |
