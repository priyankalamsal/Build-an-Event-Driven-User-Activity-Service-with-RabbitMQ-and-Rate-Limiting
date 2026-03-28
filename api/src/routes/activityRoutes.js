const express = require("express");
const { createActivityController } = require("../controllers/activityController");

function createActivityRouter(activityPublisher) {
  const router = express.Router();

  router.post("/", createActivityController(activityPublisher));

  return router;
}

module.exports = {
  createActivityRouter
};

