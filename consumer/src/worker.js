require("dotenv").config();

const amqp = require("amqplib");
const { connectToDatabase, disconnectFromDatabase } = require("./services/database");
const {
  NonRetryableError,
  processActivityMessage
} = require("./services/activityProcessor");

const DEFAULT_QUEUE_NAME = "user_activities";

function getConfig() {
  return {
    rabbitmqUrl:
      process.env.RABBITMQ_URL || "amqp://guest:guest@localhost:5672",
    databaseUrl:
      process.env.DATABASE_URL ||
      "mongodb://user:password@localhost:27017/activity_db?authSource=admin",
    queueName: process.env.ACTIVITY_QUEUE_NAME || DEFAULT_QUEUE_NAME
  };
}

async function startWorker() {
  const config = getConfig();

  await connectToDatabase(config.databaseUrl);

  const connection = await amqp.connect(config.rabbitmqUrl);
  const channel = await connection.createChannel();

  await channel.assertQueue(config.queueName, { durable: true });
  channel.prefetch(10);

  await channel.consume(config.queueName, async (message) => {
    if (!message) {
      return;
    }

    try {
      const result = await processActivityMessage(message.content);
      console.log(
        `Processed activity ${result.activityId} with status ${result.status}.`
      );
      channel.ack(message);
    } catch (error) {
      if (error instanceof NonRetryableError) {
        console.error("Dropping non-retryable message.", {
          message: error.message,
          validationErrors: error.validationErrors
        });
        channel.nack(message, false, false);
        return;
      }

      console.error("Transient worker error. Requeueing message.", error);
      channel.nack(message, false, true);
    }
  });

  const shutdown = async (signal) => {
    console.log(`Received ${signal}. Shutting down worker.`);
    await channel.close();
    await connection.close();
    await disconnectFromDatabase();
    process.exit(0);
  };

  process.on("SIGINT", () => shutdown("SIGINT"));
  process.on("SIGTERM", () => shutdown("SIGTERM"));

  console.log("Consumer worker is listening for activity events.");

  return { connection, channel };
}

if (require.main === module) {
  startWorker().catch(async (error) => {
    console.error("Failed to start worker.", error);
    await disconnectFromDatabase().catch(() => undefined);
    process.exit(1);
  });
}

module.exports = {
  DEFAULT_QUEUE_NAME,
  getConfig,
  startWorker
};
