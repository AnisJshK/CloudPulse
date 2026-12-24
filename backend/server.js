import "dotenv/config";
import { validateEnv } from "./config/env.js";
import connectDB from "./config/db.js";
import app from "./app.js";
import {
  startMonitoringScheduler,
  stopMonitoringScheduler,
} from "./jobs/monitoringScheduler.js";

validateEnv();

const port = Number(process.env.PORT) || 5000;

const startServer = async () => {
  await connectDB();

  const server = app.listen(port, () => {
    console.log(`CloudPulse server running on port ${port}`);
    if (!process.env.AWS_OWNER_EMAIL) {
      console.warn("AWS monitoring scheduler not started: configure AWS_OWNER_EMAIL.");
      return;
    }
    try {
      startMonitoringScheduler();
      console.log("CloudPulse monitoring scheduler started (every 5 minutes).");
    } catch (error) {
      console.error("CloudPulse monitoring scheduler could not start:", error.message);
    }
  });

  const shutdown = async (signal) => {
    console.log(`${signal} received. Shutting down gracefully.`);
    stopMonitoringScheduler();
    server.close(async () => {
      const mongoose = (await import("mongoose")).default;
      await mongoose.disconnect();
      process.exit(0);
    });
  };

  process.once("SIGINT", () => shutdown("SIGINT"));
  process.once("SIGTERM", () => shutdown("SIGTERM"));
};

startServer().catch((error) => {
  console.error(error.message);
  process.exit(1);
});