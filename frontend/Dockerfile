# Multi-stage non-root Dockerfile for CloudOps Frontend (React + Nginx)
FROM node:20.18.0-alpine AS builder
WORKDIR /app
COPY package.json ./
RUN npm install
COPY . .
ARG VITE_API_BASE_URL=/api/v1
ARG VITE_WS_URL=/
ARG VITE_APP_MODE=LOCAL_MODE
ENV VITE_API_BASE_URL=$VITE_API_BASE_URL
ENV VITE_WS_URL=$VITE_WS_URL
ENV VITE_APP_MODE=$VITE_APP_MODE
RUN npm run build

FROM nginx:1.27.2-alpine AS runtime
ENV API_GATEWAY_HOST=api-gateway:8000
COPY nginx.conf /etc/nginx/templates/default.conf.template
COPY --from=builder /app/dist /usr/share/nginx/html
RUN mkdir -p /etc/nginx/templates && \
    chown -R nginx:nginx /usr/share/nginx/html /var/cache/nginx /var/log/nginx /etc/nginx/conf.d /etc/nginx/templates && \
    touch /var/run/nginx.pid && chown nginx:nginx /var/run/nginx.pid
USER nginx
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD wget -qO- http://127.0.0.1:8080/healthz || exit 1
CMD ["nginx", "-g", "daemon off;"]
