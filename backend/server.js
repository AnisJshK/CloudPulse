import "dotenv/config";
import { validateEnv } from "./config/env.js";
import connectDB from "./config/db.js";
import app from "./app.js";

validateEnv();

const port = Number(process.env.PORT) || 5000;

const startServer = async () => {
  await connectDB();

  const server = app.listen(port, () => {
    console.log(`CloudPulse server running on port ${port}`);
  });

  const shutdown = async (signal) => {
    console.log(`${signal} received. Shutting down gracefully.`);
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