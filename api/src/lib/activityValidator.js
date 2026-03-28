const ISO_8601_PATTERN =
  /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?(?:Z|[+-]\d{2}:\d{2})$/;

function isPlainObject(value) {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function validateActivityPayload(input) {
  const errors = [];

  if (!isPlainObject(input)) {
    return {
      isValid: false,
      errors: ["Request body must be a JSON object."]
    };
  }

  const userId =
    typeof input.userId === "string" ? input.userId.trim() : input.userId;
  const eventType =
    typeof input.eventType === "string"
      ? input.eventType.trim()
      : input.eventType;
  const timestamp =
    typeof input.timestamp === "string"
      ? input.timestamp.trim()
      : input.timestamp;

  if (typeof userId !== "string" || userId.length === 0) {
    errors.push("userId must be a non-empty string.");
  }

  if (typeof eventType !== "string" || eventType.length === 0) {
    errors.push("eventType must be a non-empty string.");
  }

  if (typeof timestamp !== "string" || timestamp.length === 0) {
    errors.push("timestamp must be a non-empty ISO-8601 string.");
  } else if (!ISO_8601_PATTERN.test(timestamp) || Number.isNaN(Date.parse(timestamp))) {
    errors.push("timestamp must be a valid ISO-8601 string.");
  }

  if (!isPlainObject(input.payload)) {
    errors.push("payload must be a JSON object.");
  }

  if (errors.length > 0) {
    return {
      isValid: false,
      errors
    };
  }

  return {
    isValid: true,
    errors: [],
    value: {
      userId,
      eventType,
      timestamp,
      payload: input.payload
    }
  };
}

module.exports = {
  ISO_8601_PATTERN,
  isPlainObject,
  validateActivityPayload
};

