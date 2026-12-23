export const evaluateAlertConditions = (
  { instanceId, state, cpuUsage },
  { monitoringFailure = false } = {},
) => {
  if (monitoringFailure) {
    return [{
      type: "MONITORING_FAILURE",
      severity: "WARNING",
      message: `Monitoring failed for EC2 instance ${instanceId}.`,
    }];
  }

  if (state === "stopped") {
    return [{
      type: "INSTANCE_STOPPED",
      severity: "WARNING",
      message: `EC2 instance ${instanceId} is stopped.`,
    }];
  }

  if (state !== "running") return [];

  if (!Number.isFinite(cpuUsage)) return [];

  if (cpuUsage > 95) {
    return [{
      type: "CRITICAL_CPU",
      severity: "CRITICAL",
      message: `EC2 instance ${instanceId} CPU usage is ${cpuUsage.toFixed(3)}% (above 95%).`,
    }];
  }

  if (cpuUsage > 80) {
    return [{
      type: "HIGH_CPU",
      severity: "WARNING",
      message: `EC2 instance ${instanceId} CPU usage is ${cpuUsage.toFixed(3)}% (above 80%).`,
    }];
  }

  return [];
};
