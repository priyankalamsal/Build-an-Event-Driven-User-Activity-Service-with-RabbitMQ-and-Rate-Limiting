const mongoose = require("mongoose");

const activitySchema = new mongoose.Schema(
  {
    id: {
      type: String,
      required: true,
      unique: true,
      index: true
    },
    userId: {
      type: String,
      required: true,
      index: true
    },
    eventType: {
      type: String,
      required: true
    },
    timestamp: {
      type: Date,
      required: true
    },
    processedAt: {
      type: Date,
      required: true
    },
    payload: {
      type: mongoose.Schema.Types.Mixed,
      default: {}
    }
  },
  {
    versionKey: false
  }
);

module.exports =
  mongoose.models.Activity || mongoose.model("Activity", activitySchema);

