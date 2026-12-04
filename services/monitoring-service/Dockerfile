# Multi-stage non-root Dockerfile for Infrastructure Monitoring Service (monitoring-service)
FROM node:20.18.0-alpine AS builder
WORKDIR /workspace
RUN printf '{"private":true,"workspaces":["shared/node","services/monitoring-service"]}\n' > package.json
COPY shared/node/package.json ./shared/node/
COPY services/monitoring-service/package.json ./services/monitoring-service/
RUN npm install
COPY shared/node ./shared/node
COPY services/monitoring-service ./services/monitoring-service
RUN npm --workspace=@cloudops/shared run build && npm --workspace=@cloudops/monitoring-service run build

FROM node:20.18.0-alpine AS runtime
RUN addgroup -S appgroup && adduser -S appuser -G appgroup
WORKDIR /app
ENV NODE_ENV=production
COPY --from=builder /workspace/node_modules ./node_modules
# Materialize @cloudops/shared cleanly (replaces npm workspace symlink)
RUN rm -rf ./node_modules/@cloudops/shared && mkdir -p ./node_modules/@cloudops/shared
COPY --from=builder /workspace/shared/node/package.json ./node_modules/@cloudops/shared/package.json
COPY --from=builder /workspace/shared/node/dist ./node_modules/@cloudops/shared/dist
COPY --from=builder /workspace/services/monitoring-service/dist ./dist
COPY --from=builder /workspace/services/monitoring-service/package.json ./package.json
USER appuser
EXPOSE 8003
HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3 \
  CMD wget -qO- http://127.0.0.1:8003/health || exit 1
CMD ["node", "dist/server.js"]
