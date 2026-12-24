import Metric from "../models/Metric.js";
import Resource from "../models/Resource.js";
import { getCpuMetrics } from "./cloudWatchService.js";
import { listEc2Instances, toResourceStatus } from "./ec2Service.js";
import {
  createMonitoringFailureAlerts,
  evaluateAndStoreResourceAlerts,
} from "./alertService.js";
import AppError from "../utils/AppError.js";
import { getConfiguredAwsOwner } from "../utils/awsOwner.js";

const runMonitoringCycleInternal = async ({ userId }) => {
  const instances = await listEc2Instances();
  const instancesById = new Map(instances.map((instance) => [instance.instanceId, instance]));
  const resourceFilter = {
    provider: "AWS",
    instanceId: { $in: instances.map((instance) => instance.instanceId) },
    ...(userId ? { userId } : {}),
  };
  const resources = instances.length ? await Resource.find(resourceFilter) : [];

  if (resources.length) {
    await Resource.bulkWrite(resources.map((resource) => {
      const instance = instancesById.get(resource.instanceId);
      const operation = {
        updateOne: {
          filter: { _id: resource._id },
          update: {
            $set: {
              name: instance.name,
              region: instance.region,
              instanceType: instance.instanceType,
              instanceState: instance.state,
              availabilityZone: instance.availabilityZone,
              publicIp: instance.publicIp || "",
              privateIp: instance.privateIp || "",
              status: toResourceStatus(instance.state),
            },
            $unset: { memoryUsage: "" },
          },
        },
      };
      resource.instanceState = instance.state;
      resource.status = toResourceStatus(instance.state);
      resource.name = instance.name;
      resource.region = instance.region;
      resource.instanceType = instance.instanceType;
      resource.availabilityZone = instance.availabilityZone;
      resource.publicIp = instance.publicIp || "";
      resource.privateIp = instance.privateIp || "";
      return operation;
    }));
  }

  const resourceByInstanceId = new Map(resources.map((resource) => [
    resource.instanceId,
    resource,
  ]));
  const runningInstances = instances.filter((instance) =>
    instance.state === "running" && resourceByInstanceId.has(instance.instanceId));
  const readings = await getCpuMetrics(runningInstances);

  if (readings.length) {
    const readingsByInstance = new Map();
    for (const reading of readings) {
      const previous = readingsByInstance.get(reading.instanceId);
      if (!previous || reading.timestamp > previous.timestamp) {
        readingsByInstance.set(reading.instanceId, reading);
      }
    }

    const metrics = [];
    const resourceUpdates = [];
    for (const resource of resources) {
      const instanceReadings = readings.filter((reading) =>
        reading.instanceId === resource.instanceId);
      for (const reading of instanceReadings) {
        metrics.push({
          updateOne: {
            filter: {
              userId: resource.userId,
              instanceId: reading.instanceId,
              timestamp: reading.timestamp,
            },
            update: {
              $setOnInsert: {
                userId: resource.userId,
                instanceId: reading.instanceId,
                region: reading.region,
                cpuUsage: reading.cpuUsage,
                timestamp: reading.timestamp,
              },
            },
            upsert: true,
          },
        });
      }

      const latest = readingsByInstance.get(resource.instanceId);
      if (latest) {
        resourceUpdates.push({
          updateOne: {
            filter: { _id: resource._id },
            update: { $set: { cpuUsage: latest.cpuUsage } },
          },
        });
      }
    }

    if (metrics.length) await Metric.bulkWrite(metrics, { ordered: false });
    if (resourceUpdates.length) {
      await Resource.bulkWrite(resourceUpdates, { ordered: false });
    }
  }

  const readingInstanceIds = new Set(readings.map((reading) => reading.instanceId));
  const latestReadings = new Map();
  for (const reading of readings) {
    const previous = latestReadings.get(reading.instanceId);
    if (!previous || reading.timestamp > previous.timestamp) {
      latestReadings.set(reading.instanceId, reading);
    }
  }

  for (const resource of resources) {
    await evaluateAndStoreResourceAlerts(resource, {
      cpuUsage: latestReadings.get(resource.instanceId)?.cpuUsage,
    });
  }

  return {
    instancesSeen: instances.length,
    monitoredInstances: runningInstances.length,
    count: readings.length,
    readingsSaved: readings.length,
    readings,
    noDataInstanceIds: runningInstances
      .filter((instance) => !readingInstanceIds.has(instance.instanceId))
      .map((instance) => instance.instanceId),
  };
};

export const runMonitoringCycle = async (options = {}) => {
  const owner = await getConfiguredAwsOwner();
  const ownerId = owner.id;
  if (options.userId && String(options.userId) !== ownerId) {
    throw new AppError("Only the configured AWS owner can run monitoring.", 403);
  }

  try {
    return await runMonitoringCycleInternal({ userId: ownerId });
  } catch (error) {
    if (error instanceof AppError) {
      await createMonitoringFailureAlerts(ownerId);
    }
    throw error;
  }
};
