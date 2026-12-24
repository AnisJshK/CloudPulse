import request from "supertest";
import app from "../app.js";
import User from "../models/User.js";
import Resource from "../models/Resource.js";

const register = (agent, overrides = {}) =>
  agent.post("/api/auth/register").send({
    name: "Test User",
    email: "test@example.com",
    password: "password123",
    ...overrides,
  });

const createResource = (agent, overrides = {}) =>
  agent.post("/api/resources").send({
    name: "web-server",
    provider: "AWS",
    region: "us-east-1",
    instanceType: "t3.small",
    status: "Running",
    cpuUsage: 40,
    memoryUsage: 50,
    ...overrides,
  });

describe("authentication", () => {
  test("registers without returning the password hash and authenticates the cookie", async () => {
    const agent = request.agent(app);
    const response = await register(agent, { email: "TEST@example.com" });

    expect(response.status).toBe(201);
    expect(response.body.data.user.email).toBe("test@example.com");
    expect(response.body.data.user.password).toBeUndefined();
    expect(response.headers["set-cookie"][0]).toContain("HttpOnly");
    expect((await agent.get("/api/auth/me")).body.data.user.name).toBe("Test User");
    expect((await User.findOne({ email: "test@example.com" }).select("+password")).password)
      .not.toBe("password123");
  });

  test("rejects duplicate email addresses case-insensitively", async () => {
    const agent = request.agent(app);
    await register(agent);
    const response = await register(request.agent(app), { email: "TEST@example.com" });
    expect(response.status).toBe(409);
  });

  test("accepts correct credentials and rejects incorrect credentials", async () => {
    await register(request.agent(app));
    const goodLogin = await request(app).post("/api/auth/login").send({
      email: "test@example.com",
      password: "password123",
    });
    const badLogin = await request(app).post("/api/auth/login").send({
      email: "test@example.com",
      password: "incorrect",
    });

    expect(goodLogin.status).toBe(200);
    expect(goodLogin.headers["set-cookie"][0]).toContain("HttpOnly");
    expect(badLogin.status).toBe(401);
  });

  test("blocks unauthenticated resource access and supports logout", async () => {
    expect((await request(app).get("/api/resources")).status).toBe(401);
    const agent = request.agent(app);
    await register(agent);
    expect((await agent.post("/api/auth/logout")).status).toBe(200);
    expect((await agent.get("/api/resources")).status).toBe(401);
  });
});

describe("resource API", () => {
  test("creates, reads, updates, changes status and deletes a resource", async () => {
    const agent = request.agent(app);
    await register(agent);
    const created = await createResource(agent);
    const id = created.body.data.resource._id;

    expect(created.status).toBe(201);
    expect((await agent.get(`/api/resources/${id}`)).status).toBe(200);
    const updated = await agent.put(`/api/resources/${id}`).send({ cpuUsage: 70 });
    expect(updated.body.data.resource.cpuUsage).toBe(70);
    const status = await agent.patch(`/api/resources/${id}/status`).send({ status: "Stopped" });
    expect(status.body.data.resource.status).toBe("Stopped");
    expect((await agent.delete(`/api/resources/${id}`)).status).toBe(200);
    expect((await agent.get(`/api/resources/${id}`)).status).toBe(404);
  });

  test("filters resources and safely treats search text as a literal", async () => {
    const agent = request.agent(app);
    await register(agent);
    await createResource(agent, { name: "web-server" });
    await createResource(agent, { name: "db-server", provider: "Azure" });

    const filtered = await agent.get("/api/resources?provider=AWS&search=web");
    const literalRegex = await agent.get("/api/resources?search=.*");
    expect(filtered.body.data.resources).toHaveLength(1);
    expect(literalRegex.body.data.resources).toHaveLength(0);
  });

  test("does not allow another account to access a resource", async () => {
    const owner = request.agent(app);
    await register(owner);
    const created = await createResource(owner);
    const other = request.agent(app);
    await register(other, { email: "other@example.com" });

    expect((await other.get(`/api/resources/${created.body.data.resource._id}`)).status).toBe(404);
    expect((await other.put(`/api/resources/${created.body.data.resource._id}`).send({ name: "hijacked" }))
      .status).toBe(404);
    expect((await other.delete(`/api/resources/${created.body.data.resource._id}`)).status).toBe(404);
    expect(await Resource.countDocuments()).toBe(1);
  });

  test("returns account-scoped dashboard totals, averages and attention reasons", async () => {
    const agent = request.agent(app);
    await register(agent);
    await createResource(agent, { name: "busy", cpuUsage: 86, memoryUsage: 90 });
    await createResource(agent, { name: "idle", cpuUsage: 5, memoryUsage: 20 });
    await createResource(agent, { name: "broken", status: "Error", cpuUsage: 10, memoryUsage: 85 });

    const stats = await agent.get("/api/dashboard/stats");
    expect(stats.body.data.total).toBe(3);
    expect(stats.body.data.counts).toEqual({ Running: 2, Stopped: 0, Error: 1 });
    expect(stats.body.data.averageCpu).toBe(33.7);
    expect(stats.body.data.averageMemory).toBe(65);
    expect(stats.body.data.needsAttention).toHaveLength(3);
    expect(stats.body.data.needsAttention[0].reasons).toContain("Resource is in an error state");
  });

  test("excludes resources without memory usage from the memory average", async () => {
    const agent = request.agent(app);
    await register(agent);
    const user = (await agent.get("/api/auth/me")).body.data.user;
    await Resource.create({
      userId: user.id,
      name: "memory-known",
      provider: "AWS",
      cpuUsage: 50,
      memoryUsage: 60,
    });
    const missingMemoryResource = await Resource.create({
      userId: user.id,
      name: "memory-missing",
      provider: "AWS",
      cpuUsage: 50,
    });

    expect(missingMemoryResource.memoryUsage).toBeUndefined();
    const stats = await agent.get("/api/dashboard/stats");
    expect(stats.body.data.averageMemory).toBe(60);
    expect(stats.body.data.needsAttention).toEqual([]);
  });
});
