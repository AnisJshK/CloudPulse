import Resource from "../models/Resource.js";
import { getAttentionReasons } from "../utils/attentionRules.js";
import asyncHandler from "../utils/asyncHandler.js";

export const getStats = asyncHandler(async (req, res) => {
  const resources = await Resource.find({ userId: req.user.id }).sort({ createdAt: -1 });
  const counts = { Running: 0, Stopped: 0, Error: 0 };
  let cpuTotal = 0;
  let memoryTotal = 0;
  const needsAttention = [];

  for (const resource of resources) {
    counts[resource.status] += 1;
    if (Number.isFinite(resource.cpuUsage)) cpuTotal += resource.cpuUsage;
    if (Number.isFinite(resource.memoryUsage)) {
      memoryTotal += resource.memoryUsage;
    }
    const reasons = getAttentionReasons(resource);
    if (reasons.length) needsAttention.push({ ...resource.toObject(), reasons });
  }

  const total = resources.length;
  const cpuCount = resources.filter((resource) => Number.isFinite(resource.cpuUsage)).length;
  const memoryCount = resources.filter((resource) => Number.isFinite(resource.memoryUsage)).length;
  return res.json({
    success: true,
    data: {
      total,
      counts,
      averageCpu: cpuCount ? Math.round((cpuTotal / cpuCount) * 10) / 10 : 0,
      averageMemory: memoryCount ? Math.round((memoryTotal / memoryCount) * 10) / 10 : null,
      needsAttention,
    },
  });
});
