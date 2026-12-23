import { getAttentionReasons } from "../utils/attentionRules.js";

const resource = (overrides = {}) => ({
  status: "Running",
  cpuUsage: 50,
  memoryUsage: 50,
  ...overrides,
});

describe("attention rules", () => {
  test("does not flag exactly 10% CPU or exactly 85% CPU and memory", () => {
    expect(getAttentionReasons(resource({ cpuUsage: 10, memoryUsage: 85 }))).toEqual([]);
    expect(getAttentionReasons(resource({ cpuUsage: 85, memoryUsage: 85 }))).toEqual([]);
  });

  test("flags high memory, high CPU, low CPU and error status", () => {
    expect(getAttentionReasons(resource({ cpuUsage: 86 }))).toContain("CPU usage is above 85%");
    expect(getAttentionReasons(resource({ memoryUsage: 86 }))).toContain("Memory usage is above 85%");
    expect(getAttentionReasons(resource({ cpuUsage: 9 }))).toContain("CPU usage is below 10%");
    expect(getAttentionReasons(resource({ status: "Error" }))).toEqual([
      "Resource is in an error state",
    ]);
  });

  test("does not flag low usage for stopped resources", () => {
    expect(getAttentionReasons(resource({ status: "Stopped", cpuUsage: 1 }))).toEqual([]);
  });
});
