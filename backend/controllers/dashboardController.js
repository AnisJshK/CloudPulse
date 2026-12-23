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
    cpuTotal += resource.cpuUsage;
    memoryTotal += resource.memoryUsage;
    const reasons = getAttentionReasons(resource);
    if (reasons.length) needsAttention.push({ ...resource.toObject(), reasons });
  }

  const total = resources.length;
  return res.json({
    success: true,
    data: {
      total,
      counts,
      averageCpu: total ? Math.round((cpuTotal / total) * 10) / 10 : 0,
      averageMemory: total ? Math.round((memoryTotal / total) * 10) / 10 : 0,
      needsAttention,
    },
  });
});
