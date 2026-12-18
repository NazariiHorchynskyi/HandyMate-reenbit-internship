# Client images. Build context: src/client.
#   --target dev  Angular dev server for local Docker Compose
#   --target web  production build served by nginx (last stage, so a plain `docker build` produces it)

# Keep in sync with .nvmrc.
ARG NODE_VERSION=24

# ---- dev: Angular dev server ----
FROM node:${NODE_VERSION}-alpine AS dev

# No interactive analytics prompt from the Angular CLI inside the container.
ENV NG_CLI_ANALYTICS=false

# Run as the image's non-root "node" user; it must own /app because ng serve writes its cache there.
WORKDIR /app
RUN chown node:node /app
USER node

# Install dependencies first, so the layer is cached until package files change.
COPY --chown=node:node package.json package-lock.json ./
RUN npm ci

COPY --chown=node:node . .

EXPOSE 4200
CMD ["npx", "ng", "serve", "--host", "0.0.0.0", "--port", "4200"]

# ---- build: production build of the Angular app ----
FROM node:${NODE_VERSION}-alpine AS build
ENV NG_CLI_ANALYTICS=false
WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci

COPY . .
RUN npm run build

# ---- web: nginx serves the build; API_URL and BLOB_ORIGIN are read when the container starts ----
FROM nginxinc/nginx-unprivileged:1.29-alpine AS web

# Links the package on GitHub Container Registry to this repository.
LABEL org.opencontainers.image.source="https://github.com/Reenbit/camp-2026-mmartsinko"

# API_URL and BLOB_ORIGIN (the origin of the file storage, allowed in the CSP img-src and connect-src, see nginx/default.conf.template) have no default:
# the container refuses to start without them. HSTS_MAX_AGE is short: browsers cache a wrong value.
ENV HSTS_MAX_AGE=300

# At start the image fills in the template (${API_URL}, ${API_WS_ORIGIN}, ${BLOB_ORIGIN}, ${HSTS_MAX_AGE}); the check script runs before it.
# The image has no filter for which variables it replaces: a variable that is not set stays a literal ${...}, so the check script requires each one.
COPY nginx/default.conf.template /etc/nginx/templates/default.conf.template
COPY --chmod=755 nginx/10-check-api-url.sh /docker-entrypoint.d/10-check-api-url.sh
# Sets API_WS_ORIGIN (API_URL with wss://) for the CSP connect-src; sourced by the entrypoint, so it must be executable.
COPY --chmod=755 nginx/15-api-ws-origin.envsh /docker-entrypoint.d/15-api-ws-origin.envsh
COPY --from=build /app/dist/client/browser /usr/share/nginx/html

EXPOSE 8080
