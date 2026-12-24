import { getAttentionReasons } from "../utils/attentionRules.js";

const resource = (overrides = {}) => ({
  status: "Running",
  cpuUsage: 50,
  memoryUsage: 50,
  ...overrides,
});

describe("attention rules", () => {
  test("does not flag CPU or memory at exactly 80% or 95%", () => {
    expect(getAttentionReasons(resource({ cpuUsage: 80, memoryUsage: 80 }))).toEqual([]);
    expect(getAttentionReasons(resource({ cpuUsage: 95, memoryUsage: 95 })))
      .toContain("CPU usage is above 80% (warning)");
  });

  test("uses warning above 80% and critical above 95% for CPU and memory", () => {
    expect(getAttentionReasons(resource({ cpuUsage: 80.1 })))
      .toContain("CPU usage is above 80% (warning)");
    expect(getAttentionReasons(resource({ cpuUsage: 95.1 })))
      .toContain("CPU usage is above 95% (critical)");
    expect(getAttentionReasons(resource({ memoryUsage: 80.1 })))
      .toContain("Memory usage is above 80% (warning)");
    expect(getAttentionReasons(resource({ memoryUsage: 95.1 })))
      .toContain("Memory usage is above 95% (critical)");
    expect(getAttentionReasons(resource({ cpuUsage: 9 }))).toContain("CPU usage is below 10%");
    expect(getAttentionReasons(resource({ memoryUsage: undefined })))
      .not.toContain("Memory usage is above 80% (warning)");
  });

  test("preserves error-state attention", () => {
    expect(getAttentionReasons(resource({ status: "Error" }))).toEqual([
      "Resource is in an error state",
    ]);
  });

  test("does not flag low usage for stopped resources", () => {
    expect(getAttentionReasons(resource({ status: "Stopped", cpuUsage: 1 }))).toEqual([]);
  });
});
