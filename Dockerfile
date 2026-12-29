# syntax=docker/dockerfile:1

# --- Build stage ---
FROM node:22-alpine AS build
WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci

COPY . .

# Same-origin API by default: Caddy reverse-proxies /api/* to the backend,
# so the SPA calls relative /api/v1 (also the code default when unset).
# Override only if the API is intentionally served from another origin.
ARG VITE_API_BASE_URL=/api/v1
ENV VITE_API_BASE_URL=$VITE_API_BASE_URL
RUN npm run build

# --- Runtime stage ---
FROM caddy:2-alpine

COPY Caddyfile /etc/caddy/Caddyfile
COPY --from=build /app/dist /srv

# DOMAIN: public hostname for automatic HTTPS (e.g. example.com).
# Unset -> localhost with Caddy's internal CA; http://localhost -> plain
# HTTP for local smoke tests. See the Caddyfile header for details.
# No secrets belong in this image.
#
# Runs as root like the stock Caddy image so it can bind 80/443 directly;
# ACME challenges and the HTTP->HTTPS redirect assume those ports.
# Persist /data (certificates) and /config in compose volumes
# (caddy_data / caddy_config), or certificates are re-issued on recreate.
EXPOSE 80 443
