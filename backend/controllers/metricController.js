import Metric from "../models/Metric.js";
import { runMonitoringNow } from "../jobs/monitoringScheduler.js";
import asyncHandler from "../utils/asyncHandler.js";

export const syncCpuMetrics = asyncHandler(async (req, res) => {
  const result = await runMonitoringNow({ userId: req.user.id });
  if (result.skipped) {
    return res.status(409).json({
      success: false,
      message: "A monitoring run is already in progress. Try again shortly.",
    });
  }
  return res.json({ success: true, message: "CloudWatch CPU metrics synchronized", data: result });
});

export const getMetricHistory = asyncHandler(async (req, res) => {
  const filter = { userId: req.user.id };
  if (req.validatedQuery.instanceId) {
    filter.instanceId = req.validatedQuery.instanceId;
  }

  const metrics = await Metric.find(filter)
    .sort({ timestamp: -1 })
    .limit(req.validatedQuery.limit);

  return res.json({ success: true, data: { count: metrics.length, metrics } });
});
