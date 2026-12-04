# Multi-stage non-root Dockerfile for API Gateway (api-gateway)
FROM node:20.18.0-alpine AS builder
WORKDIR /workspace
RUN printf '{"private":true,"workspaces":["shared/node","services/api-gateway"]}\n' > package.json
COPY shared/node/package.json ./shared/node/
COPY services/api-gateway/package.json ./services/api-gateway/
RUN npm install
COPY shared/node ./shared/node
COPY services/api-gateway ./services/api-gateway
RUN npm --workspace=@cloudops/shared run build && npm --workspace=@cloudops/api-gateway run build

FROM node:20.18.0-alpine AS runtime
RUN addgroup -S appgroup && adduser -S appuser -G appgroup
WORKDIR /app
ENV NODE_ENV=production
COPY --from=builder /workspace/node_modules ./node_modules
# Materialize @cloudops/shared cleanly (replaces npm workspace symlink)
RUN rm -rf ./node_modules/@cloudops/shared && mkdir -p ./node_modules/@cloudops/shared
COPY --from=builder /workspace/shared/node/package.json ./node_modules/@cloudops/shared/package.json
COPY --from=builder /workspace/shared/node/dist ./node_modules/@cloudops/shared/dist
COPY --from=builder /workspace/services/api-gateway/dist ./dist
COPY --from=builder /workspace/services/api-gateway/package.json ./package.json
USER appuser
EXPOSE 8000
HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3 \
  CMD wget -qO- http://127.0.0.1:8000/health || exit 1
CMD ["node", "dist/server.js"]
