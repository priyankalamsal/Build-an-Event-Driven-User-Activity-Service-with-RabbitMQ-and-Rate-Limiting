const mongoose = require("mongoose");

async function connectToDatabase(uri, logger = console) {
  await mongoose.connect(uri);
  logger.info("Connected to MongoDB.");
  return mongoose.connection;
}

async function disconnectFromDatabase() {
  await mongoose.disconnect();
}

module.exports = {
  connectToDatabase,
  disconnectFromDatabase
};

