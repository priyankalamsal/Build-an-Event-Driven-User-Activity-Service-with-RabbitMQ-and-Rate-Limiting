const amqp = require("amqplib");

const DEFAULT_QUEUE_NAME = "user_activities";

class RabbitMqPublisher {
  constructor({ url, queueName = DEFAULT_QUEUE_NAME, logger = console }) {
    this.url = url;
    this.queueName = queueName;
    this.logger = logger;
    this.connection = null;
    this.channel = null;
  }

  async connect() {
    if (this.channel) {
      return;
    }

    this.connection = await amqp.connect(this.url);
    this.connection.on("close", () => {
      this.logger.warn("RabbitMQ connection closed.");
      this.connection = null;
      this.channel = null;
    });
    this.connection.on("error", (error) => {
      this.logger.error("RabbitMQ connection error.", error);
    });

    this.channel = await this.connection.createConfirmChannel();
    await this.channel.assertQueue(this.queueName, { durable: true });
  }

  isHealthy() {
    return Boolean(this.channel);
  }

  async publishActivity(activity) {
    if (!this.channel) {
      const error = new Error("RabbitMQ channel is not available.");
      error.code = "PUBLISH_UNAVAILABLE";
      throw error;
    }

    this.channel.sendToQueue(
      this.queueName,
      Buffer.from(JSON.stringify(activity)),
      {
        persistent: true,
        contentType: "application/json"
      }
    );

    await this.channel.waitForConfirms();
  }

  async close() {
    if (this.channel) {
      await this.channel.close();
      this.channel = null;
    }

    if (this.connection) {
      await this.connection.close();
      this.connection = null;
    }
  }
}

module.exports = {
  DEFAULT_QUEUE_NAME,
  RabbitMqPublisher
};

