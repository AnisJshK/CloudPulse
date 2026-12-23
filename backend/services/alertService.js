import Alert from "../models/Alert.js";
import Resource from "../models/Resource.js";
import { evaluateAlertConditions } from "../utils/alertRules.js";

const getActiveKey = (userId, instanceId, type) =>
  `${userId}:${instanceId}:${type}`;

const resolveCondition = async (userId, instanceId, type) => {
  await Alert.updateOne(
    {
      userId,
      instanceId,
      type,
      status: { $in: ["ACTIVE", "ACKNOWLEDGED"] },
    },
    { $set: { status: "RESOLVED" }, $unset: { activeKey: 1 } },
  );
};

const createIfNotActive = async (userId, instanceId, condition) => {
  const activeKey = getActiveKey(userId, instanceId, condition.type);
  try {
    await Alert.updateOne(
      { activeKey },
      {
        $setOnInsert: {
          userId,
          instanceId,
          ...condition,
          status: "ACTIVE",
          activeKey,
        },
      },
      { upsert: true },
    );
  } catch (error) {
    if (error.code !== 11000) throw error;
  }
};

export const evaluateAndStoreResourceAlerts = async (
  resource,
  { cpuUsage, monitoringFailure = false } = {},
) => {
  const userId = resource.userId;
  const instanceId = resource.instanceId;
  const conditions = evaluateAlertConditions(
    { instanceId, state: resource.instanceState, cpuUsage },
    { monitoringFailure },
  );

  const typesToEvaluate = monitoringFailure
    ? ["MONITORING_FAILURE"]
    : resource.instanceState === "running"
      ? Number.isFinite(cpuUsage)
        ? ["HIGH_CPU", "CRITICAL_CPU", "INSTANCE_STOPPED", "MONITORING_FAILURE"]
        : ["INSTANCE_STOPPED", "MONITORING_FAILURE"]
      : ["HIGH_CPU", "CRITICAL_CPU", "INSTANCE_STOPPED", "MONITORING_FAILURE"];

  const conditionTypes = new Set(conditions.map((condition) => condition.type));
  for (const type of typesToEvaluate) {
    if (!conditionTypes.has(type)) {
      await resolveCondition(userId, instanceId, type);
    }
  }

  for (const condition of conditions) {
    await createIfNotActive(userId, instanceId, condition);
  }

  return conditions;
};

export const createMonitoringFailureAlerts = async (userId) => {
  const filter = { provider: "AWS", instanceId: { $exists: true, $ne: "" } };
  if (userId) filter.userId = userId;
  const resources = await Resource.find(filter).select("userId instanceId instanceState");

  for (const resource of resources) {
    await evaluateAndStoreResourceAlerts(resource, { monitoringFailure: true });
  }
  return resources.length;
};
