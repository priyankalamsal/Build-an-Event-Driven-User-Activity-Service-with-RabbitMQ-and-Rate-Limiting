# API Documentation

## Base URL

`http://localhost:3000`

## Health Check

### `GET /health`

Returns the readiness of the API and whether the RabbitMQ publisher channel is connected.

#### Example response

```json
{
  "status": "ok",
  "rabbitmqConnected": true
}
```

#### Status codes

- `200 OK`: API is healthy and RabbitMQ is connected.
- `503 Service Unavailable`: API is running but RabbitMQ is unavailable.

## Activity Ingestion

### `POST /api/v1/activities`

Validates an activity payload, applies IP-based rate limiting, and publishes the event to the `user_activities` RabbitMQ queue for asynchronous processing.

#### Request body

```json
{
  "userId": "a1b2c3d4-e5f6-7890-1234-567890abcdef",
  "eventType": "user_login",
  "timestamp": "2026-03-29T10:00:00Z",
  "payload": {
    "ipAddress": "192.168.1.1",
    "device": "desktop",
    "browser": "Chrome"
  }
}
```

#### Field rules

- `userId`: required non-empty string
- `eventType`: required non-empty string
- `timestamp`: required ISO-8601 string
- `payload`: required JSON object

#### Success response

Status: `202 Accepted`

```json
{
  "message": "Activity accepted for processing.",
  "activityId": "c874d18d-5d80-451c-a7e3-d9444d223071"
}
```

#### Validation error response

Status: `400 Bad Request`

```json
{
  "message": "Validation failed.",
  "errors": [
    "userId must be a non-empty string.",
    "eventType must be a non-empty string."
  ]
}
```

#### Invalid JSON response

Status: `400 Bad Request`

```json
{
  "message": "Invalid JSON payload."
}
```

#### Rate-limited response

Status: `429 Too Many Requests`

Headers:

- `Retry-After`: seconds until another request is allowed
- `X-RateLimit-Limit`: configured max requests per window
- `X-RateLimit-Remaining`: remaining requests in the current window

```json
{
  "message": "Rate limit exceeded. Try again later.",
  "retryAfter": 60
}
```

#### Queue unavailable response

Status: `503 Service Unavailable`

```json
{
  "message": "Activity queue is unavailable. Please retry later."
}
```

## Notes

- Rate limit policy: `50 requests / 60 seconds / IP`
- Queue name: `user_activities`
- Messages are published as JSON with a generated `id` field used by the consumer for persistence and duplicate protection

