const Activity = require("../models/Activity");

const ISO_8601_PATTERN =
  /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?(?:Z|[+-]\d{2}:\d{2})$/;

class NonRetryableError extends Error {
  constructor(message, options = {}) {
    super(message);
    this.name = "NonRetryableError";
    this.cause = options.cause;
    this.validationErrors = options.validationErrors || [];
  }
}

function isPlainObject(value) {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function parseActivityMessage(messageContent) {
  let parsedMessage;

  try {
    parsedMessage = JSON.parse(messageContent.toString("utf8"));
  } catch (error) {
    throw new NonRetryableError("Message is not valid JSON.", { cause: error });
  }

  const validationErrors = [];

  if (typeof parsedMessage.id !== "string" || parsedMessage.id.trim().length === 0) {
    validationErrors.push("id must be a non-empty string.");
  }

  if (
    typeof parsedMessage.userId !== "string" ||
    parsedMessage.userId.trim().length === 0
  ) {
    validationErrors.push("userId must be a non-empty string.");
  }

  if (
    typeof parsedMessage.eventType !== "string" ||
    parsedMessage.eventType.trim().length === 0
  ) {
    validationErrors.push("eventType must be a non-empty string.");
  }

  if (
    typeof parsedMessage.timestamp !== "string" ||
    !ISO_8601_PATTERN.test(parsedMessage.timestamp) ||
    Number.isNaN(Date.parse(parsedMessage.timestamp))
  ) {
    validationErrors.push("timestamp must be a valid ISO-8601 string.");
  }

  if (!isPlainObject(parsedMessage.payload)) {
    validationErrors.push("payload must be a JSON object.");
  }

  if (validationErrors.length > 0) {
    throw new NonRetryableError("Message validation failed.", {
      validationErrors
    });
  }

  return {
    id: parsedMessage.id.trim(),
    userId: parsedMessage.userId.trim(),
    eventType: parsedMessage.eventType.trim(),
    timestamp: parsedMessage.timestamp,
    payload: parsedMessage.payload
  };
}

async function processActivityMessage(
  messageContent,
  {
    activityModel = Activity,
    now = () => new Date()
  } = {}
) {
  const activity = parseActivityMessage(messageContent);

  try {
    await activityModel.create({
      id: activity.id,
      userId: activity.userId,
      eventType: activity.eventType,
      timestamp: new Date(activity.timestamp),
      processedAt: now(),
      payload: activity.payload
    });
  } catch (error) {
    if (error && error.code === 11000) {
      return {
        status: "duplicate",
        activityId: activity.id
      };
    }

    throw error;
  }

  return {
    status: "stored",
    activityId: activity.id
  };
}

module.exports = {
  NonRetryableError,
  parseActivityMessage,
  processActivityMessage
};

