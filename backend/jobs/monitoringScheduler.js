import cron from "node-cron";
import { runMonitoringCycle } from "../services/monitoringService.js";

export const createMonitoringScheduler = ({
  schedule = cron.schedule,
  monitor = runMonitoringCycle,
  logger = console,
} = {}) => {
  let task = null;
  let isRunning = false;

  const run = async (options) => {
    if (isRunning) return { skipped: true };

    isRunning = true;
    try {
      return await monitor(options);
    } finally {
      isRunning = false;
    }
  };

  const onSchedule = () => run().catch((error) => {
    logger.error("[Monitoring] Scheduled run failed:", error.message);
  });

  return {
    start() {
      if (task) return task;
      task = schedule("*/5 * * * *", onSchedule);
      return task;
    },
    stop() {
      if (!task) return;
      task.stop();
      task = null;
    },
    runNow(options) {
      return run(options);
    },
  };
};

const monitoringScheduler = createMonitoringScheduler();

export const startMonitoringScheduler = () => monitoringScheduler.start();
export const stopMonitoringScheduler = () => monitoringScheduler.stop();
export const runMonitoringNow = (options) => monitoringScheduler.runNow(options);
