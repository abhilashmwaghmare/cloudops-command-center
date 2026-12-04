# Multi-stage non-root Dockerfile for Authentication Service (auth-service)
FROM node:20.18.0-alpine AS builder
WORKDIR /workspace
RUN printf '{"private":true,"workspaces":["shared/node","services/auth-service"]}\n' > package.json
COPY shared/node/package.json ./shared/node/
COPY services/auth-service/package.json ./services/auth-service/
RUN npm install
COPY shared/node ./shared/node
COPY services/auth-service ./services/auth-service
RUN npm --workspace=@cloudops/shared run build && npm --workspace=@cloudops/auth-service run build

FROM node:20.18.0-alpine AS runtime
RUN addgroup -S appgroup && adduser -S appuser -G appgroup
WORKDIR /app
ENV NODE_ENV=production
COPY --from=builder /workspace/node_modules ./node_modules
# Materialize @cloudops/shared cleanly (replaces npm workspace symlink)
RUN rm -rf ./node_modules/@cloudops/shared && mkdir -p ./node_modules/@cloudops/shared
COPY --from=builder /workspace/shared/node/package.json ./node_modules/@cloudops/shared/package.json
COPY --from=builder /workspace/shared/node/dist ./node_modules/@cloudops/shared/dist
COPY --from=builder /workspace/services/auth-service/dist ./dist
COPY --from=builder /workspace/services/auth-service/package.json ./package.json
USER appuser
EXPOSE 8001
HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3 \
  CMD wget -qO- http://127.0.0.1:8001/health || exit 1
CMD ["node", "dist/server.js"]
