# Stage 1: Build React + Vite production bundle
FROM node:24-slim AS frontend-builder

WORKDIR /build/frontend
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci

COPY frontend/ ./
COPY docs/contracts /build/docs/contracts
ENV VITE_API_BASE_URL=/backend
ENV VITE_AUTH_PROFILE=accounts
RUN npm run build

# Stage 2: Python 3.11 runtime + Nginx same-origin reverse proxy
FROM python:3.11-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    OMP_NUM_THREADS=1 \
    OPENBLAS_NUM_THREADS=1 \
    PORT=7860

RUN apt-get update && apt-get install -y --no-install-recommends \
    nginx \
    gettext-base \
    fonts-dejavu-core \
    libgomp1 \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app

COPY requirements.txt ./
RUN pip install --no-cache-dir -r requirements.txt

COPY backend ./backend
COPY src ./src
COPY models ./models
COPY data/processed ./data/processed
COPY reports/k ./reports/k
COPY scripts ./scripts
COPY deploy ./deploy
COPY --from=frontend-builder /build/frontend/dist ./frontend/dist

RUN sed -i 's/\r$//' /app/deploy/entrypoint.sh \
    && chmod +x /app/deploy/entrypoint.sh \
    && useradd -m -u 1000 appuser \
    && chown -R appuser:appuser /app

USER appuser

EXPOSE 7860

CMD ["/app/deploy/entrypoint.sh"]
