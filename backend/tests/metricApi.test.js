import { afterEach, jest } from "@jest/globals";
import request from "supertest";
import app from "../app.js";
import { cloudWatchClient, ec2Client } from "../config/aws.js";
import Metric from "../models/Metric.js";
import Resource from "../models/Resource.js";

afterEach(() => {
  jest.restoreAllMocks();
});

const signIn = async (email = process.env.AWS_OWNER_EMAIL) => {
  const agent = request.agent(app);
  const response = await agent.post("/api/auth/register").send({
    name: "Metric Test User",
    email,
    password: "password123",
  });
  expect(response.status).toBe(201);
  return agent;
};

const addRunningInstance = (userId, instanceId = "i-0123456789abcdef0") =>
  Resource.create({
    userId,
    name: "monitored-server",
    provider: "AWS",
    region: "us-east-1",
    instanceType: "t3.small",
    status: "Running",
    instanceId,
    instanceState: "running",
    cpuUsage: 0,
  });

const mockRunningInstance = (instanceId = "i-0123456789abcdef0") =>
  jest.spyOn(ec2Client, "send").mockResolvedValueOnce({
    Reservations: [{
      Instances: [{
        InstanceId: instanceId,
        InstanceType: "t3.small",
        Placement: { AvailabilityZone: "us-east-1a" },
        State: { Name: "running" },
        Tags: [{ Key: "Name", Value: "monitored-server" }],
      }],
    }],
  });

describe("CloudWatch CPU metrics API", () => {
  test("requires authentication for metric sync and history", async () => {
    const ec2Send = jest.spyOn(ec2Client, "send");
    const cloudWatchSend = jest.spyOn(cloudWatchClient, "send");

    expect((await request(app).post("/api/metrics/sync")).status).toBe(401);
    expect((await request(app).get("/api/metrics")).status).toBe(401);
    expect(ec2Send).not.toHaveBeenCalled();
    expect(cloudWatchSend).not.toHaveBeenCalled();
  });

  test("requests five-minute average EC2 CPU and stores returned historical readings", async () => {
    const agent = await signIn();
    const user = (await agent.get("/api/auth/me")).body.data.user;
    await addRunningInstance(user.id);
    mockRunningInstance();
    const latest = new Date("2026-12-23T10:05:00.000Z");
    const earlier = new Date("2026-12-23T10:00:00.000Z");
    const send = jest.spyOn(cloudWatchClient, "send").mockResolvedValueOnce({
      MetricDataResults: [{
        Id: "cpu_0",
        Timestamps: [latest, earlier],
        Values: [77.5, 35],
        StatusCode: "Complete",
      }],
    });

    const response = await agent.post("/api/metrics/sync");
    const command = send.mock.calls[0][0];
    const history = await agent.get("/api/metrics?instanceId=i-0123456789abcdef0");
    const resource = await Resource.findOne({ userId: user.id, instanceId: "i-0123456789abcdef0" });

    expect(response.status).toBe(200);
    expect(response.body.data.count).toBe(2);
    expect(command.input.MetricDataQueries).toEqual([{
      Id: "cpu_0",
      MetricStat: {
        Metric: {
          Namespace: "AWS/EC2",
          MetricName: "CPUUtilization",
          Dimensions: [{ Name: "InstanceId", Value: "i-0123456789abcdef0" }],
        },
        Period: 300,
        Stat: "Average",
      },
      ReturnData: true,
    }]);
    expect(command.input.EndTime).toBeInstanceOf(Date);
    expect(command.input.StartTime.getTime()).toBe(command.input.EndTime.getTime() - 15 * 60 * 1000);
    expect(history.body.data.metrics).toHaveLength(2);
    expect(history.body.data.metrics[0].cpuUsage).toBe(77.5);
    expect(resource.cpuUsage).toBe(77.5);
  });

  test("does not persist or display missing CloudWatch data as zero", async () => {
    const agent = await signIn();
    const user = (await agent.get("/api/auth/me")).body.data.user;
    await addRunningInstance(user.id);
    mockRunningInstance();
    jest.spyOn(cloudWatchClient, "send").mockResolvedValueOnce({
      MetricDataResults: [{ Id: "cpu_0", Timestamps: [], Values: [], StatusCode: "PartialData" }],
    });

    const response = await agent.post("/api/metrics/sync");
    const resource = await Resource.findOne({ userId: user.id, instanceId: "i-0123456789abcdef0" });

    expect(response.body.data.count).toBe(0);
    expect(response.body.data.noDataInstanceIds).toEqual(["i-0123456789abcdef0"]);
    expect(await Metric.countDocuments({ userId: user.id })).toBe(0);
    expect(resource.cpuUsage).toBe(0);
  });

  test("manually triggers a monitoring run for the signed-in user's instances", async () => {
    const agent = await signIn();
    const user = (await agent.get("/api/auth/me")).body.data.user;
    await addRunningInstance(user.id);
    mockRunningInstance();
    jest.spyOn(cloudWatchClient, "send").mockResolvedValueOnce({
      MetricDataResults: [{
        Id: "cpu_0",
        Timestamps: [new Date("2026-12-23T10:05:00.000Z")],
        Values: [12.5],
      }],
    });

    const response = await agent.post("/api/monitoring/run");

    expect(response.status).toBe(200);
    expect(response.body.data.readingsSaved).toBe(1);
    expect(await Metric.countDocuments({ userId: user.id })).toBe(1);
  });

  test("does not return another user's metric history and validates query parameters", async () => {
    const owner = await signIn();
    const ownerId = (await owner.get("/api/auth/me")).body.data.user.id;
    await Metric.create({
      userId: ownerId,
      instanceId: "i-0123456789abcdef0",
      region: "us-east-1",
      cpuUsage: 42,
      timestamp: new Date(),
    });
    const other = await signIn("metric-other@example.com");

    expect((await other.get("/api/metrics")).status).toBe(403);
    expect((await owner.get("/api/metrics?instanceId=invalid")).status).toBe(400);
    expect((await owner.get("/api/metrics?limit=501")).status).toBe(400);
    expect((await owner.get("/api/metrics?limit=1")).body.data.metrics).toHaveLength(1);
  });

  test("blocks metric sync for an authenticated non-owner", async () => {
    const other = await signIn("not-the-owner@example.com");
    const ec2Send = jest.spyOn(ec2Client, "send");
    const cloudWatchSend = jest.spyOn(cloudWatchClient, "send");

    expect((await other.post("/api/metrics/sync")).status).toBe(403);
    expect(ec2Send).not.toHaveBeenCalled();
    expect(cloudWatchSend).not.toHaveBeenCalled();
  });

  test("scheduled monitoring writes only to the configured owner's resources", async () => {
    const owner = await signIn();
    const ownerUser = (await owner.get("/api/auth/me")).body.data.user;
    await addRunningInstance(ownerUser.id);
    const otherUser = await (await signIn("other-instance-owner@example.com"))
      .get("/api/auth/me");
    const otherResource = await addRunningInstance(
      otherUser.body.data.user.id,
      "i-0123456789abcdef0",
    );
    otherResource.cpuUsage = 55;
    await otherResource.save();

    jest.spyOn(ec2Client, "send").mockResolvedValueOnce({
      Reservations: [{
        Instances: [{
          InstanceId: "i-0123456789abcdef0",
          InstanceType: "t3.small",
          Placement: { AvailabilityZone: "us-east-1a" },
          State: { Name: "running" },
          Tags: [{ Key: "Name", Value: "owner-instance" }],
        }],
      }],
    });
    jest.spyOn(cloudWatchClient, "send").mockResolvedValueOnce({
      MetricDataResults: [{
        Id: "cpu_0",
        Timestamps: [new Date("2026-12-23T10:05:00.000Z")],
        Values: [42],
      }],
    });

    const { runMonitoringCycle } = await import("../services/monitoringService.js");
    await runMonitoringCycle();

    const ownerResource = await Resource.findOne({ userId: ownerUser.id });
    const unchangedOtherResource = await Resource.findById(otherResource.id);
    expect(ownerResource.cpuUsage).toBe(42);
    expect(ownerResource.memoryUsage).toBeUndefined();
    expect(unchangedOtherResource.cpuUsage).toBe(55);
    expect(await Metric.countDocuments({ userId: ownerUser.id })).toBe(1);
    expect(await Metric.countDocuments({ userId: otherUser.body.data.user.id })).toBe(0);
  });

  test("returns safe CloudWatch permission errors", async () => {
    const agent = await signIn();
    const user = (await agent.get("/api/auth/me")).body.data.user;
    await addRunningInstance(user.id);
    mockRunningInstance();
    jest.spyOn(cloudWatchClient, "send").mockRejectedValueOnce(
      Object.assign(new Error("private CloudWatch details"), { name: "AccessDeniedException" }),
    );

    const response = await agent.post("/api/metrics/sync");

    expect(response.status).toBe(403);
    expect(response.body.message).toMatch(/cloudwatch:GetMetricData/);
    expect(JSON.stringify(response.body)).not.toContain("private CloudWatch details");
  });
});
