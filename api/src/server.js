require("dotenv").config();

const { createApp } = require("./app");
const { RabbitMqPublisher } = require("./services/rabbitmqPublisher");

function getConfig() {
  return {
    port: Number(process.env.API_PORT || 3000),
    rabbitmqUrl:
      process.env.RABBITMQ_URL || "amqp://guest:guest@localhost:5672",
    queueName: process.env.ACTIVITY_QUEUE_NAME || "user_activities",
    rateLimitWindowMs: Number(process.env.RATE_LIMIT_WINDOW_MS || 60_000),
    rateLimitMaxRequests: Number(process.env.RATE_LIMIT_MAX_REQUESTS || 50)
  };
}

async function startServer() {
  const config = getConfig();
  const activityPublisher = new RabbitMqPublisher({
    url: config.rabbitmqUrl,
    queueName: config.queueName
  });

  await activityPublisher.connect();

  const app = createApp({
    activityPublisher,
    rateLimiterOptions: {
      windowMs: config.rateLimitWindowMs,
      maxRequests: config.rateLimitMaxRequests
    }
  });

  const server = app.listen(config.port, () => {
    console.log(`API service listening on port ${config.port}`);
  });

  const shutdown = async (signal) => {
    console.log(`Received ${signal}. Shutting down API service.`);
    server.close(async () => {
      await activityPublisher.close();
      process.exit(0);
    });
  };

  process.on("SIGINT", () => shutdown("SIGINT"));
  process.on("SIGTERM", () => shutdown("SIGTERM"));

  return { app, server, activityPublisher };
}

if (require.main === module) {
  startServer().catch((error) => {
    console.error("Failed to start API service.", error);
    process.exit(1);
  });
}

module.exports = {
  getConfig,
  startServer
};
