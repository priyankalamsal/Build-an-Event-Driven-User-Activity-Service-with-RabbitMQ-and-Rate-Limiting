# Event Tracker

An event-driven microservice system for ingesting user activity events, queueing them with RabbitMQ, and processing them asynchronously into MongoDB.

## Architecture

```mermaid
flowchart LR
    Client["Client / API Consumer"] --> API["Express API"]
    API --> RL["Sliding Window Rate Limiter"]
    RL --> V["Payload Validation"]
    V --> MQ["RabbitMQ Queue<br/>user_activities"]
    MQ --> Worker["Consumer Worker"]
    Worker --> DB["MongoDB"]
```

### Design decisions

- The API service is intentionally thin. It validates input, rate-limits per IP, and publishes to RabbitMQ so ingestion stays fast and decoupled from persistence.
- RabbitMQ uses a durable queue and persistent messages. The API publishes through a confirm channel, and the consumer uses explicit `ack`/`nack` semantics.
- The consumer stores activities in MongoDB with a unique `id` generated at ingestion time. Duplicate inserts are treated as idempotent no-ops.
- The rate limiter uses an in-memory sliding window. This satisfies the exercise requirements cleanly, while the README calls out Redis as the next step for distributed deployments.

## Tech stack

- Node.js 20
- Express
- RabbitMQ
- MongoDB with Mongoose
- Docker Compose
- Jest and Supertest

## Project structure

```text
.
├── api
│   ├── src
│   └── tests
├── consumer
│   ├── src
│   └── tests
├── API_DOCS.md
├── docker-compose.yml
└── .env.example
```

## Prerequisites

- Docker Desktop or Docker Engine with Compose
- Node.js 20+ and npm 10+ if you want to run tests locally outside containers

## One-command startup

```bash
docker compose up --build
```

This starts:

- API service at `http://localhost:3000`
- RabbitMQ broker at `amqp://localhost:5672`
- RabbitMQ management UI at `http://localhost:15672`
- MongoDB at `mongodb://localhost:27017`

RabbitMQ management credentials:

- Username: `guest`
- Password: `guest`

MongoDB credentials:

- Username: `user`
- Password: `password`
- Database: `activity_db`

## Environment variables

Environment variables are documented in [`.env.example`](./.env.example). Docker Compose already uses the correct internal service URLs, so the example values are most useful for running the API or consumer directly on your host machine.

- `RABBITMQ_URL`: RabbitMQ connection URL
- `DATABASE_URL`: MongoDB connection URL used by the consumer
- `API_PORT`: API port
- `ACTIVITY_QUEUE_NAME`: queue name shared by API and consumer
- `RATE_LIMIT_WINDOW_MS`: rate-limit window duration
- `RATE_LIMIT_MAX_REQUESTS`: maximum requests per IP within the window

## API usage

### Submit an activity

```bash
curl -i -X POST http://localhost:3000/api/v1/activities \
  -H "Content-Type: application/json" \
  -d '{
    "userId": "a1b2c3d4-e5f6-7890-1234-567890abcdef",
    "eventType": "user_login",
    "timestamp": "2026-03-29T10:00:00Z",
    "payload": {
      "ipAddress": "192.168.1.1",
      "device": "desktop",
      "browser": "Chrome"
    }
  }'
```

Expected response:

```json
{
  "message": "Activity accepted for processing.",
  "activityId": "generated-uuid"
}
```

### Health endpoint

```bash
curl http://localhost:3000/health
```

## Running tests

### Local host

```bash
cd api && npm install && npm test
cd ../consumer && npm install && npm test
```

### Inside Docker

```bash
docker compose run --rm api npm test
docker compose run --rm consumer npm test
```

## What is tested

- API payload validation
- API publish behavior
- API malformed JSON handling
- API rate limiting
- Consumer message parsing
- Consumer persistence behavior
- Consumer duplicate handling

## Data model

Stored activity documents include:

- `id`
- `userId`
- `eventType`
- `timestamp`
- `processedAt`
- `payload`

## Failure handling

- Invalid API input returns `400 Bad Request` with descriptive validation errors.
- Rate-limited requests return `429 Too Many Requests` and a `Retry-After` header.
- If RabbitMQ is unavailable, the API returns `503 Service Unavailable`.
- The consumer drops non-retryable malformed messages with `nack(..., false, false)`.
- The consumer requeues transient failures with `nack(..., false, true)`.

## RabbitMQ verification

After submitting activities:

1. Open `http://localhost:15672`.
2. Sign in with `guest` / `guest`.
3. Open the `Queues and Streams` section.
4. Confirm the `user_activities` queue exists and message counters change as requests are published and consumed.

Example RabbitMQ management UI capture from the local stack:

![RabbitMQ queue view](./assets/rabbitmq-ui.png)

## Scaling note

The current IP rate limiter uses in-memory state, which is excellent for a single API replica and easy to reason about in tests. For horizontal scaling, Redis-backed token bucket or sliding-window storage would be the next production-grade step.

## API reference

Full endpoint documentation lives in [`API_DOCS.md`](./API_DOCS.md).
# Build-an-Event-Driven-User-Activity-Service-with-RabbitMQ-and-Rate-Limiting
