import { runMonitoringNow } from "../jobs/monitoringScheduler.js";
import asyncHandler from "../utils/asyncHandler.js";

export const runMonitoring = asyncHandler(async (req, res) => {
  const result = await runMonitoringNow({ userId: req.user.id });
  if (result.skipped) {
    return res.status(409).json({
      success: false,
      message: "A monitoring run is already in progress. Try again shortly.",
    });
  }

  return res.json({
    success: true,
    message: "Monitoring run completed",
    data: result,
  });
});
