export const getAttentionReasons = (resource) => {
  const reasons = [];

  if (resource.status === "Error") {
    reasons.push("Resource is in an error state");
  }

  if (resource.status === "Running" && resource.cpuUsage > 85) {
    reasons.push("CPU usage is above 85%");
  }

  if (resource.status === "Running" && resource.memoryUsage > 85) {
    reasons.push("Memory usage is above 85%");
  }

  if (resource.status === "Running" && resource.cpuUsage < 10) {
    reasons.push("CPU usage is below 10%");
  }

  return reasons;
};
