const {
  NonRetryableError,
  parseActivityMessage,
  processActivityMessage
} = require("../src/services/activityProcessor");

describe("activityProcessor", () => {
  it("parses a valid RabbitMQ message", () => {
    const activity = parseActivityMessage(
      Buffer.from(
        JSON.stringify({
          id: "evt-123",
          userId: "user-123",
          eventType: "user_login",
          timestamp: "2026-03-29T10:00:00Z",
          payload: {
            ipAddress: "192.168.1.1"
          }
        })
      )
    );

    expect(activity).toEqual({
      id: "evt-123",
      userId: "user-123",
      eventType: "user_login",
      timestamp: "2026-03-29T10:00:00Z",
      payload: {
        ipAddress: "192.168.1.1"
      }
    });
  });

  it("throws a non-retryable error for malformed JSON", () => {
    expect(() => parseActivityMessage(Buffer.from("{bad json"))).toThrow(
      NonRetryableError
    );
  });

  it("throws a non-retryable error for invalid message fields", () => {
    expect(() =>
      parseActivityMessage(
        Buffer.from(
          JSON.stringify({
            id: "",
            userId: "user-123",
            eventType: "",
            timestamp: "bad-date",
            payload: []
          })
        )
      )
    ).toThrow(NonRetryableError);
  });

  it("stores a validated activity in the database model", async () => {
    const activityModel = {
      create: jest.fn().mockResolvedValue(undefined)
    };
    const processedAt = new Date("2026-03-29T10:01:00Z");

    const result = await processActivityMessage(
      Buffer.from(
        JSON.stringify({
          id: "evt-456",
          userId: "user-456",
          eventType: "checkout_started",
          timestamp: "2026-03-29T10:00:00Z",
          payload: {
            cartSize: 3
          }
        })
      ),
      {
        activityModel,
        now: () => processedAt
      }
    );

    expect(result).toEqual({
      status: "stored",
      activityId: "evt-456"
    });
    expect(activityModel.create).toHaveBeenCalledWith({
      id: "evt-456",
      userId: "user-456",
      eventType: "checkout_started",
      timestamp: new Date("2026-03-29T10:00:00Z"),
      processedAt,
      payload: {
        cartSize: 3
      }
    });
  });

  it("treats duplicate database inserts as idempotent", async () => {
    const activityModel = {
      create: jest.fn().mockRejectedValue({ code: 11000 })
    };

    const result = await processActivityMessage(
      Buffer.from(
        JSON.stringify({
          id: "evt-789",
          userId: "user-789",
          eventType: "user_logout",
          timestamp: "2026-03-29T10:00:00Z",
          payload: {
            source: "mobile"
          }
        })
      ),
      {
        activityModel
      }
    );

    expect(result).toEqual({
      status: "duplicate",
      activityId: "evt-789"
    });
  });
});
