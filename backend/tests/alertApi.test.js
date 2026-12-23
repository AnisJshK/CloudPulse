import { afterEach, jest } from "@jest/globals";
import request from "supertest";
import app from "../app.js";
import Alert from "../models/Alert.js";
import Resource from "../models/Resource.js";
import { evaluateAndStoreResourceAlerts } from "../services/alertService.js";
import { ec2Client } from "../config/aws.js";
import { runMonitoringCycle } from "../services/monitoringService.js";

afterEach(() => {
  jest.restoreAllMocks();
});

const signIn = async (email) => {
  const agent = request.agent(app);
  const response = await agent.post("/api/auth/register").send({
    name: "Alert Test User",
    email,
    password: "password123",
  });
  expect(response.status).toBe(201);
  return agent;
};

const makeResource = async (agent, overrides = {}) => {
  const user = (await agent.get("/api/auth/me")).body.data.user;
  return Resource.create({
    userId: user.id,
    name: "alert-target",
    provider: "AWS",
    region: "ap-south-1",
    instanceType: "t3.micro",
    status: "Running",
    instanceId: "i-0123456789abcdef0",
    instanceState: "running",
    ...overrides,
  });
};

describe("alert lifecycle", () => {
  test("creates one high CPU alert and prevents duplicates while active or acknowledged", async () => {
    const agent = await signIn("alerts-high@example.com");
    const resource = await makeResource(agent);
    await evaluateAndStoreResourceAlerts(resource, { cpuUsage: 85 });
    await evaluateAndStoreResourceAlerts(resource, { cpuUsage: 91 });
    let alerts = await Alert.find({ userId: resource.userId });

    expect(alerts).toHaveLength(1);
    expect(alerts[0]).toMatchObject({ type: "HIGH_CPU", severity: "WARNING", status: "ACTIVE" });

    const acknowledged = await agent.patch(`/api/alerts/${alerts[0].id}/acknowledge`);
    await evaluateAndStoreResourceAlerts(resource, { cpuUsage: 92 });
    alerts = await Alert.find({ userId: resource.userId });

    expect(acknowledged.body.data.alert.status).toBe("ACKNOWLEDGED");
    expect(alerts).toHaveLength(1);
    expect(alerts[0].status).toBe("ACKNOWLEDGED");
  });

  test("uses a critical alert above 95% and resolves lower-severity breach on escalation", async () => {
    const agent = await signIn("alerts-critical@example.com");
    const resource = await makeResource(agent);
    await evaluateAndStoreResourceAlerts(resource, { cpuUsage: 90 });
    await evaluateAndStoreResourceAlerts(resource, { cpuUsage: 96 });
    const alerts = await Alert.find({ userId: resource.userId }).sort({ type: 1 });

    expect(alerts).toHaveLength(2);
    expect(alerts.find((alert) => alert.type === "HIGH_CPU").status).toBe("RESOLVED");
    expect(alerts.find((alert) => alert.type === "CRITICAL_CPU"))
      .toMatchObject({ severity: "CRITICAL", status: "ACTIVE" });
  });

  test("resolves cleared alerts and permits a new alert after a future breach", async () => {
    const agent = await signIn("alerts-rebreach@example.com");
    const resource = await makeResource(agent);
    await evaluateAndStoreResourceAlerts(resource, { cpuUsage: 85 });
    let alert = await Alert.findOne({ userId: resource.userId, type: "HIGH_CPU" });
    await agent.patch(`/api/alerts/${alert.id}/resolve`);
    await evaluateAndStoreResourceAlerts(resource, { cpuUsage: 20 });
    await evaluateAndStoreResourceAlerts(resource, { cpuUsage: 88 });
    const alerts = await Alert.find({ userId: resource.userId, type: "HIGH_CPU" }).sort({ createdAt: 1 });

    expect(alerts).toHaveLength(2);
    expect(alerts[0].status).toBe("RESOLVED");
    expect(alerts[1].status).toBe("ACTIVE");
  });

  test("resolves a stopped alert after a successful running-state check", async () => {
    const agent = await signIn("alerts-recovery@example.com");
    const resource = await makeResource(agent, { instanceState: "stopped" });
    await evaluateAndStoreResourceAlerts(resource);
    resource.instanceState = "running";
    await evaluateAndStoreResourceAlerts(resource, { cpuUsage: 20 });

    const alert = await Alert.findOne({ userId: resource.userId, type: "INSTANCE_STOPPED" });
    expect(alert.status).toBe("RESOLVED");
  });

  test("creates stopped and monitoring-failure warnings without duplicates", async () => {
    const agent = await signIn("alerts-status@example.com");
    const resource = await makeResource(agent, { instanceState: "stopped" });
    await evaluateAndStoreResourceAlerts(resource);
    await evaluateAndStoreResourceAlerts(resource);
    await evaluateAndStoreResourceAlerts(resource, { monitoringFailure: true });
    await evaluateAndStoreResourceAlerts(resource, { monitoringFailure: true });
    const alerts = await Alert.find({ userId: resource.userId }).sort({ type: 1 });

    expect(alerts).toHaveLength(2);
    expect(alerts.map((alert) => alert.type)).toEqual(["INSTANCE_STOPPED", "MONITORING_FAILURE"]);
    expect(alerts.every((alert) => alert.severity === "WARNING")).toBe(true);
  });

  test("records a monitoring failure when AWS access fails", async () => {
    const owner = await signIn("alerts-monitoring-failure@example.com");
    const resource = await makeResource(owner);
    jest.spyOn(ec2Client, "send").mockRejectedValueOnce(
      Object.assign(new Error("AWS request detail"), { name: "UnauthorizedOperation" }),
    );

    await expect(runMonitoringCycle({ userId: resource.userId })).rejects.toMatchObject({
      statusCode: 403,
    });
    const alert = await Alert.findOne({ userId: resource.userId });

    expect(alert).toMatchObject({
      type: "MONITORING_FAILURE",
      severity: "WARNING",
      status: "ACTIVE",
    });
  });

  test("lists alerts for the owner and blocks unauthenticated or foreign alert modifications", async () => {
    const owner = await signIn("alerts-owner@example.com");
    const resource = await makeResource(owner, { instanceState: "stopped" });
    await evaluateAndStoreResourceAlerts(resource);
    const alert = await Alert.findOne({ userId: resource.userId });
    const other = await signIn("alerts-other@example.com");

    expect((await request(app).get("/api/alerts")).status).toBe(401);
    expect((await owner.get("/api/alerts")).body.data.alerts).toHaveLength(1);
    expect((await other.get("/api/alerts")).body.data.alerts).toHaveLength(0);
    expect((await other.patch(`/api/alerts/${alert.id}/acknowledge`)).status).toBe(404);
    expect((await other.patch(`/api/alerts/${alert.id}/resolve`)).status).toBe(404);
    expect((await owner.patch("/api/alerts/not-an-id/resolve")).status).toBe(400);
  });

  test("acknowledges and resolves owned alerts; resolving is safe to retry", async () => {
    const owner = await signIn("alerts-actions@example.com");
    const resource = await makeResource(owner, { instanceState: "stopped" });
    await evaluateAndStoreResourceAlerts(resource);
    const alert = await Alert.findOne({ userId: resource.userId });

    expect((await owner.patch(`/api/alerts/${alert.id}/acknowledge`)).body.data.alert.status)
      .toBe("ACKNOWLEDGED");
    expect((await owner.patch(`/api/alerts/${alert.id}/resolve`)).body.data.alert.status)
      .toBe("RESOLVED");
    expect((await owner.patch(`/api/alerts/${alert.id}/resolve`)).body.data.alert.status)
      .toBe("RESOLVED");
    expect(await Alert.countDocuments({ userId: resource.userId })).toBe(1);
  });
});
