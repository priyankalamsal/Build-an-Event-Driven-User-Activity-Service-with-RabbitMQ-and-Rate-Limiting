const { randomUUID } = require("crypto");
const { validateActivityPayload } = require("../lib/activityValidator");

function createActivityController(activityPublisher) {
  return async function createActivity(req, res, next) {
    const validationResult = validateActivityPayload(req.body);

    if (!validationResult.isValid) {
      return res.status(400).json({
        message: "Validation failed.",
        errors: validationResult.errors
      });
    }

    const activity = {
      id: randomUUID(),
      ...validationResult.value
    };

    try {
      await activityPublisher.publishActivity(activity);
    } catch (error) {
      if (error.code === "PUBLISH_UNAVAILABLE") {
        return res.status(503).json({
          message: "Activity queue is unavailable. Please retry later."
        });
      }

      return next(error);
    }

    return res.status(202).json({
      message: "Activity accepted for processing.",
      activityId: activity.id
    });
  };
}

module.exports = {
  createActivityController
};

