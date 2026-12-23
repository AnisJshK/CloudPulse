import { jest } from "@jest/globals";
import { createMonitoringScheduler } from "../jobs/monitoringScheduler.js";

describe("monitoring scheduler", () => {
  test("schedules every five minutes and starts only once", () => {
    const task = { stop: jest.fn() };
    const schedule = jest.fn(() => task);
    const monitor = jest.fn();
    const scheduler = createMonitoringScheduler({ schedule, monitor });

    expect(scheduler.start()).toBe(task);
    expect(scheduler.start()).toBe(task);
    expect(schedule).toHaveBeenCalledTimes(1);
    expect(schedule.mock.calls[0][0]).toBe("*/5 * * * *");
    expect(monitor).not.toHaveBeenCalled();

    scheduler.stop();
    expect(task.stop).toHaveBeenCalledTimes(1);
  });

  test("skips overlapping scheduled runs", async () => {
    let scheduledCallback;
    let finishMonitor;
    const monitor = jest.fn()
      .mockImplementationOnce(() => new Promise((resolve) => {
        finishMonitor = resolve;
      }))
      .mockResolvedValue({ readingsSaved: 1 });
    const scheduler = createMonitoringScheduler({
      schedule: (expression, callback) => {
        scheduledCallback = callback;
        return { stop() {} };
      },
      monitor,
    });

    scheduler.start();
    const firstRun = scheduledCallback();
    await expect(scheduler.runNow()).resolves.toEqual({ skipped: true });
    expect(monitor).toHaveBeenCalledTimes(1);

    finishMonitor({ readingsSaved: 1 });
    await expect(firstRun).resolves.toEqual({ readingsSaved: 1 });
    await expect(scheduler.runNow({ userId: "user-1" })).resolves.toEqual({ readingsSaved: 1 });
    expect(monitor).toHaveBeenLastCalledWith({ userId: "user-1" });
  });

  test("logs scheduled monitoring failures without crashing the scheduler", async () => {
    const logger = { error: jest.fn() };
    let scheduledCallback;
    const scheduler = createMonitoringScheduler({
      schedule: (expression, callback) => {
        scheduledCallback = callback;
        return { stop() {} };
      },
      monitor: jest.fn().mockRejectedValue(new Error("AWS temporarily unavailable")),
      logger,
    });

    scheduler.start();
    await scheduledCallback();

    expect(logger.error).toHaveBeenCalledWith(
      "[Monitoring] Scheduled run failed:",
      "AWS temporarily unavailable",
    );
  });
});
