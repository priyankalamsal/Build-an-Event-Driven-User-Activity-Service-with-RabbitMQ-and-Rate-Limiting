const request = require("supertest");
const { createApp } = require("../src/app");

describe("POST /api/v1/activities", () => {
  function createTestApp(overrides = {}) {
    const activityPublisher = {
      publishActivity: jest.fn().mockResolvedValue(undefined),
      isHealthy: jest.fn().mockReturnValue(true),
      ...overrides
    };

    const app = createApp({
      activityPublisher,
      rateLimiterOptions: {
        windowMs: 60_000,
        maxRequests: 50
      }
    });

    return { app, activityPublisher };
  }

  it("accepts a valid activity and publishes it", async () => {
    const { app, activityPublisher } = createTestApp();

    const response = await request(app)
      .post("/api/v1/activities")
      .set("X-Forwarded-For", "203.0.113.10")
      .send({
        userId: "a1b2c3d4-e5f6-7890-1234-567890abcdef",
        eventType: "user_login",
        timestamp: "2026-03-29T10:00:00Z",
        payload: {
          ipAddress: "192.168.1.10",
          device: "desktop",
          browser: "Chrome"
        }
      });

    expect(response.status).toBe(202);
    expect(response.body.message).toBe("Activity accepted for processing.");
    expect(response.body.activityId).toEqual(expect.any(String));
    expect(activityPublisher.publishActivity).toHaveBeenCalledTimes(1);
    expect(activityPublisher.publishActivity).toHaveBeenCalledWith(
      expect.objectContaining({
        id: expect.any(String),
        userId: "a1b2c3d4-e5f6-7890-1234-567890abcdef",
        eventType: "user_login",
        timestamp: "2026-03-29T10:00:00Z"
      })
    );
  });

  it("returns 400 when validation fails", async () => {
    const { app } = createTestApp();

    const response = await request(app)
      .post("/api/v1/activities")
      .set("X-Forwarded-For", "203.0.113.11")
      .send({
        userId: "",
        eventType: "",
        timestamp: "not-a-date",
        payload: []
      });

    expect(response.status).toBe(400);
    expect(response.body.message).toBe("Validation failed.");
    expect(response.body.errors).toEqual([
      "userId must be a non-empty string.",
      "eventType must be a non-empty string.",
      "timestamp must be a valid ISO-8601 string.",
      "payload must be a JSON object."
    ]);
  });

  it("returns 400 for malformed JSON", async () => {
    const { app } = createTestApp();

    const response = await request(app)
      .post("/api/v1/activities")
      .set("X-Forwarded-For", "203.0.113.12")
      .set("Content-Type", "application/json")
      .send("{bad json");

    expect(response.status).toBe(400);
    expect(response.body).toEqual({
      message: "Invalid JSON payload."
    });
  });

  it("returns 503 when RabbitMQ is unavailable", async () => {
    const { app } = createTestApp({
      publishActivity: jest.fn().mockRejectedValue(
        Object.assign(new Error("queue unavailable"), {
          code: "PUBLISH_UNAVAILABLE"
        })
      )
    });

    const response = await request(app)
      .post("/api/v1/activities")
      .set("X-Forwarded-For", "203.0.113.13")
      .send({
        userId: "user-1",
        eventType: "page_view",
        timestamp: "2026-03-29T10:00:00Z",
        payload: {
          route: "/home"
        }
      });

    expect(response.status).toBe(503);
    expect(response.body).toEqual({
      message: "Activity queue is unavailable. Please retry later."
    });
  });
});

