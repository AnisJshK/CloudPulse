import { evaluateAlertConditions } from "../utils/alertRules.js";

const instance = (overrides = {}) => ({
  instanceId: "i-0123456789abcdef0",
  state: "running",
  cpuUsage: 40,
  ...overrides,
});

describe("alert evaluation rules", () => {
  test("does not warn at 80% and reserves critical severity for values above 95%", () => {
    expect(evaluateAlertConditions(instance({ cpuUsage: 80 }))).toEqual([]);
    expect(evaluateAlertConditions(instance({ cpuUsage: 95 }))).toMatchObject([
      { type: "HIGH_CPU", severity: "WARNING" },
    ]);
  });

  test("creates a warning above 80% CPU", () => {
    expect(evaluateAlertConditions(instance({ cpuUsage: 80.1 }))).toMatchObject([
      { type: "HIGH_CPU", severity: "WARNING" },
    ]);
  });

  test("creates critical rather than warning above 95% CPU", () => {
    expect(evaluateAlertConditions(instance({ cpuUsage: 95.1 }))).toMatchObject([
      { type: "CRITICAL_CPU", severity: "CRITICAL" },
    ]);
  });

  test("does not alert at or below 80%, or when CPU data is missing", () => {
    expect(evaluateAlertConditions(instance({ cpuUsage: 80 }))).toEqual([]);
    expect(evaluateAlertConditions(instance({ cpuUsage: undefined }))).toEqual([]);
  });

  test("flags stopped instances and monitoring failures as warnings", () => {
    expect(evaluateAlertConditions(instance({ state: "stopped" }))).toMatchObject([
      { type: "INSTANCE_STOPPED", severity: "WARNING" },
    ]);
    expect(evaluateAlertConditions(instance({ state: "stopping" }))).toEqual([]);
    expect(evaluateAlertConditions(instance(), { monitoringFailure: true })).toMatchObject([
      { type: "MONITORING_FAILURE", severity: "WARNING" },
    ]);
  });
});
