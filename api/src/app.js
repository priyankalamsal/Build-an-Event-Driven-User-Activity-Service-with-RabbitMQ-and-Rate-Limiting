const express = require("express");
const { createRateLimiter } = require("./middlewares/rateLimiter");
const { createActivityRouter } = require("./routes/activityRoutes");

function createApp({
  activityPublisher,
  rateLimiterOptions = {}
}) {
  const app = express();

  app.set("trust proxy", true);
  app.use(express.json({ limit: "1mb" }));

  app.get("/health", (req, res) => {
    const rabbitmqConnected = activityPublisher.isHealthy();

    return res.status(rabbitmqConnected ? 200 : 503).json({
      status: rabbitmqConnected ? "ok" : "degraded",
      rabbitmqConnected
    });
  });

  app.use(
    "/api/v1/activities",
    createRateLimiter(rateLimiterOptions),
    createActivityRouter(activityPublisher)
  );

  app.use((error, req, res, next) => {
    if (error instanceof SyntaxError && error.status === 400 && "body" in error) {
      return res.status(400).json({
        message: "Invalid JSON payload."
      });
    }

    console.error("Unhandled API error.", error);
    return res.status(500).json({
      message: "Internal server error."
    });
  });

  return app;
}

module.exports = {
  createApp
};

