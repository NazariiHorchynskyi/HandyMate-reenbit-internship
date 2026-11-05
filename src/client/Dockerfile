# Angular dev server for local Docker Compose. Build context: src/client.
# Not a production image: the production build is verified in CI (1.1-T8).

# Keep in sync with .nvmrc.
ARG NODE_VERSION=24
FROM node:${NODE_VERSION}-alpine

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
