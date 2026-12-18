# ---- Tahap 1: build frontend React (Vite) ----
FROM node:22-alpine AS fe
WORKDIR /fe
COPY frontend/package*.json ./
RUN npm ci
COPY frontend/ ./
ARG VITE_API_BASE_URL
ARG VITE_GOOGLE_CLIENT_ID
RUN npm run build

# ---- Tahap 2: PHP melayani hasil build + /api ----
FROM php:8.3-cli
RUN docker-php-ext-install pdo_mysql
WORKDIR /app
COPY backend/ ./backend/
COPY --from=fe /fe/dist ./dist
COPY router.php ./router.php
CMD ["sh", "-c", "php -S 0.0.0.0:${PORT:-8080} -t /app/dist /app/router.php"]
