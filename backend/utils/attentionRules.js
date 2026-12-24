export const getAttentionReasons = (resource) => {
  const reasons = [];

  if (resource.status === "Error") {
    reasons.push("Resource is in an error state");
  }

  if (resource.status === "Running" && resource.cpuUsage > 95) {
    reasons.push("CPU usage is above 95% (critical)");
  } else if (resource.status === "Running" && resource.cpuUsage > 80) {
    reasons.push("CPU usage is above 80% (warning)");
  }

  if (resource.status === "Running" && Number.isFinite(resource.memoryUsage)) {
    if (resource.memoryUsage > 95) {
      reasons.push("Memory usage is above 95% (critical)");
    } else if (resource.memoryUsage > 80) {
      reasons.push("Memory usage is above 80% (warning)");
    }
  }

  if (resource.status === "Running" && resource.cpuUsage < 10) {
    reasons.push("CPU usage is below 10%");
  }

  return reasons;
};
