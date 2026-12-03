# syntax=docker/dockerfile:1.7

ARG NODE_VERSION=22-bookworm-slim

FROM node:${NODE_VERSION} AS runtime

ARG SERVICE_NAME
ENV NODE_ENV=production \
    NODE_OPTIONS=--enable-source-maps \
    npm_config_audit=false \
    npm_config_fund=false \
    npm_config_update_notifier=false

WORKDIR /app

# CI runs the Nx prune target on its native runner before invoking Docker. The
# remaining npm install runs in the target ARM64 image, so native dependencies
# are still installed for the ECS runtime architecture without QEMU compiling
# the complete TypeScript application.
COPY --chown=node:node dist/${SERVICE_NAME}/package.json ./package.json
COPY --chown=node:node dist/${SERVICE_NAME}/package-lock.json ./package-lock.json
RUN --mount=type=cache,target=/root/.npm,sharing=locked \
    npm ci --omit=dev

COPY --chown=node:node dist/${SERVICE_NAME}/ ./

USER node

CMD ["node", "main.js"]
