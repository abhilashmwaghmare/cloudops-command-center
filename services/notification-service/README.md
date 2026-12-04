# Service 10: Notification Service (`notification-service`)

- **Port**: `8009`
- **Runtime**: Node.js 20 + Express 4 + Socket.IO 4 + TypeScript
- **Owned PostgreSQL Schema**: `notifications` (`notifications`, `notification_preferences`, `email_deliveries`)
- **Responsibilities**:
  - Real-time Socket.IO WebSocket gateway broadcasting live metrics, alerts, incidents, deployments, logs, and notifications
  - Consume Redis Pub/Sub channels and optional Kafka topics (`cloudops.*`)
  - Persist in-app notifications with read/unread state and user preferences
  - Pluggable email delivery provider (`mock` for local dev, configurable `smtp` for production)
- **Implementation Phase**: Phase 4 & Phase 7
