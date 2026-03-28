const request = require("supertest");
const { createApp } = require("../src/app");

describe("Rate limiter middleware", () => {
  it("blocks requests above the configured threshold", async () => {
    const app = createApp({
      activityPublisher: {
        publishActivity: jest.fn().mockResolvedValue(undefined),
        isHealthy: jest.fn().mockReturnValue(true)
      },
      rateLimiterOptions: {
        windowMs: 60_000,
        maxRequests: 2
      }
    });

    const activityPayload = {
      userId: "user-1",
      eventType: "page_view",
      timestamp: "2026-03-29T10:00:00Z",
      payload: {
        route: "/pricing"
      }
    };

    const firstResponse = await request(app)
      .post("/api/v1/activities")
      .set("X-Forwarded-For", "198.51.100.25")
      .send(activityPayload);

    const secondResponse = await request(app)
      .post("/api/v1/activities")
      .set("X-Forwarded-For", "198.51.100.25")
      .send(activityPayload);

    const thirdResponse = await request(app)
      .post("/api/v1/activities")
      .set("X-Forwarded-For", "198.51.100.25")
      .send(activityPayload);

    expect(firstResponse.status).toBe(202);
    expect(secondResponse.status).toBe(202);
    expect(thirdResponse.status).toBe(429);
    expect(thirdResponse.headers["retry-after"]).toBe("60");
    expect(thirdResponse.body).toEqual({
      message: "Rate limit exceeded. Try again later.",
      retryAfter: 60
    });
  });
});

