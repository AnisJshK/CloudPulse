import Metric from "../models/Metric.js";
import Resource from "../models/Resource.js";
import asyncHandler from "../utils/asyncHandler.js";
import { getCpuMetrics } from "../services/cloudWatchService.js";

export const syncCpuMetrics = asyncHandler(async (req, res) => {
  const instances = await Resource.find({
    userId: req.user.id,
    provider: "AWS",
    instanceId: { $exists: true, $ne: "" },
    instanceState: "running",
  }).select("instanceId region");

  const readings = await getCpuMetrics(instances);
  if (readings.length) {
    await Metric.bulkWrite(
      readings.map((reading) => ({
        updateOne: {
          filter: {
            userId: req.user.id,
            instanceId: reading.instanceId,
            timestamp: reading.timestamp,
          },
          update: { $setOnInsert: { ...reading, userId: req.user.id } },
          upsert: true,
        },
      })),
      { ordered: false },
    );

    const latest = new Map();
    for (const reading of readings) {
      const current = latest.get(reading.instanceId);
      if (!current || reading.timestamp > current.timestamp) {
        latest.set(reading.instanceId, reading);
      }
    }

    await Promise.all([...latest].map(([instanceId, reading]) =>
      Resource.updateOne(
        { userId: req.user.id, instanceId },
        { $set: { cpuUsage: reading.cpuUsage } },
      ),
    ));
  }

  return res.json({
    success: true,
    message: "CloudWatch CPU metrics synchronized",
    data: {
      count: readings.length,
      readings,
      noDataInstanceIds: instances
        .filter((instance) => !readings.some((reading) => reading.instanceId === instance.instanceId))
        .map((instance) => instance.instanceId),
    },
  });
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
