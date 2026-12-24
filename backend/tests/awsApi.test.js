import { afterEach, jest } from "@jest/globals";
import request from "supertest";
import app from "../app.js";
import { ec2Client } from "../config/aws.js";
import Resource from "../models/Resource.js";

afterEach(() => {
  jest.restoreAllMocks();
});

const signIn = async (overrides = {}) => {
  const agent = request.agent(app);
  const response = await agent.post("/api/auth/register").send({
    name: "AWS Test User",
    email: process.env.AWS_OWNER_EMAIL,
    password: "password123",
    ...overrides,
  });
  expect(response.status).toBe(201);
  return agent;
};

const awsInstance = (overrides = {}) => ({
  InstanceId: "i-0123456789abcdef0",
  InstanceType: "t3.small",
  Placement: { AvailabilityZone: "us-east-1a" },
  State: { Name: "running" },
  Tags: [{ Key: "Name", Value: "api-server" }],
  PublicIpAddress: "203.0.113.10",
  PrivateIpAddress: "10.0.0.12",
  ...overrides,
});

describe("AWS EC2 API", () => {
  test("requires an authenticated session before contacting AWS", async () => {
    const send = jest.spyOn(ec2Client, "send");
    const response = await request(app).get("/api/aws/instances");
    const syncResponse = await request(app).post("/api/aws/sync");

    expect(response.status).toBe(401);
    expect(syncResponse.status).toBe(401);
    expect(send).not.toHaveBeenCalled();
  });

  test("blocks an authenticated user who is not the configured AWS owner", async () => {
    const other = await signIn({ email: "other-user@example.com" });
    const send = jest.spyOn(ec2Client, "send");

    expect((await other.get("/api/aws/instances")).status).toBe(403);
    expect((await other.post("/api/aws/sync")).status).toBe(403);
    expect(send).not.toHaveBeenCalled();
  });

  test("lists EC2 instances with normalized AWS fields and follows pagination", async () => {
    const agent = await signIn();
    const send = jest.spyOn(ec2Client, "send")
      .mockResolvedValueOnce({
        Reservations: [{ Instances: [awsInstance()] }],
        NextToken: "next-page",
      })
      .mockResolvedValueOnce({
        Reservations: [{ Instances: [awsInstance({
          InstanceId: "i-second",
          Tags: [],
          State: { Name: "stopped" },
          PublicIpAddress: undefined,
        })] }],
      });

    const response = await agent.get("/api/aws/instances");

    expect(response.status).toBe(200);
    expect(response.body.data.count).toBe(2);
    expect(response.body.data.instances[0]).toEqual({
      instanceId: "i-0123456789abcdef0",
      name: "api-server",
      instanceType: "t3.small",
      availabilityZone: "us-east-1a",
      region: "us-east-1",
      state: "running",
      publicIp: "203.0.113.10",
      privateIp: "10.0.0.12",
    });
    expect(response.body.data.instances[1].name).toBe("i-second");
    expect(response.body.data.instances[1].publicIp).toBeNull();
    expect(send.mock.calls[1][0].input).toEqual({ NextToken: "next-page" });
  });

  test("syncs EC2 metadata without duplicating records or replacing manual resources", async () => {
    const agent = await signIn();
    const user = (await agent.get("/api/auth/me")).body.data.user;
    await agent.post("/api/resources").send({
      name: "manually-added",
      provider: "AWS",
      region: "us-east-1",
    });
    const send = jest.spyOn(ec2Client, "send")
      .mockResolvedValueOnce({ Reservations: [{ Instances: [awsInstance()] }] })
      .mockResolvedValueOnce({
        Reservations: [{ Instances: [awsInstance({ Tags: [{ Key: "Name", Value: "api-renamed" }] })] }],
      });

    expect((await agent.post("/api/aws/sync")).status).toBe(200);
    const secondSync = await agent.post("/api/aws/sync");
    const resources = await Resource.find({ userId: user.id }).sort({ instanceId: 1 });

    expect(secondSync.body.data.count).toBe(1);
    expect(await Resource.countDocuments({ userId: user.id, instanceId: "i-0123456789abcdef0" })).toBe(1);
    expect(resources).toHaveLength(2);
    expect(resources.find((item) => item.instanceId).name).toBe("api-renamed");
    expect(resources.find((item) => item.instanceId).instanceState).toBe("running");
    expect(resources.find((item) => item.instanceId).memoryUsage).toBeUndefined();
    expect(resources.find((item) => !item.instanceId).name).toBe("manually-added");
    expect(send).toHaveBeenCalledTimes(2);
  });

  test("does not allow manual mutation of AWS-synced instance resources", async () => {
    const agent = await signIn();
    const user = (await agent.get("/api/auth/me")).body.data.user;
    const resource = await Resource.create({
      userId: user.id,
      name: "synced-instance",
      provider: "AWS",
      region: "ap-south-1",
      instanceType: "t3.micro",
      instanceId: "i-076caf7998f746d6a",
      instanceState: "stopped",
    });

    const update = await agent.put(`/api/resources/${resource.id}`).send({ name: "edited" });
    const status = await agent.patch(`/api/resources/${resource.id}/status`).send({ status: "Running" });
    const deletion = await agent.delete(`/api/resources/${resource.id}`);

    expect(update.status).toBe(403);
    expect(status.status).toBe(403);
    expect(deletion.status).toBe(403);
    expect((await Resource.findById(resource.id)).name).toBe("synced-instance");
  });

  test("returns a safe permission error without AWS internals", async () => {
    const agent = await signIn();
    jest.spyOn(ec2Client, "send").mockRejectedValueOnce(
      Object.assign(new Error("private AWS request detail"), { name: "UnauthorizedOperation" }),
    );

    const response = await agent.get("/api/aws/instances");

    expect(response.status).toBe(403);
    expect(response.body.message).toMatch(/ec2:DescribeInstances/);
    expect(JSON.stringify(response.body)).not.toContain("private AWS request detail");
    expect(response.body.stack).toBeUndefined();
  });

  test("reports missing AWS credentials without leaking provider details", async () => {
    const agent = await signIn();
    jest.spyOn(ec2Client, "send").mockRejectedValueOnce(
      Object.assign(new Error("sensitive credentials provider details"), {
        name: "CredentialsProviderError",
      }),
    );

    const response = await agent.post("/api/aws/sync");

    expect(response.status).toBe(503);
    expect(response.body.message).toMatch(/AWS credentials are unavailable/);
    expect(JSON.stringify(response.body)).not.toContain("sensitive credentials provider details");
  });

  test("returns a clear configuration error for an invalid AWS region", async () => {
    const agent = await signIn();
    jest.spyOn(ec2Client, "send").mockRejectedValueOnce(
      Object.assign(new Error("private endpoint detail"), {
        name: "AuthorizationHeaderMalformed",
      }),
    );

    const response = await agent.get("/api/aws/instances");

    expect(response.status).toBe(400);
    expect(response.body.message).toMatch(/Check AWS_REGION/);
    expect(JSON.stringify(response.body)).not.toContain("private endpoint detail");
  });
});
