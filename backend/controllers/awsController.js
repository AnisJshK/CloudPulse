import Resource from "../models/Resource.js";
import asyncHandler from "../utils/asyncHandler.js";
import { listEc2Instances, toResourceStatus } from "../services/ec2Service.js";

export const getInstances = asyncHandler(async (req, res) => {
  const instances = await listEc2Instances();

  return res.json({
    success: true,
    data: {
      region: process.env.AWS_REGION || "us-east-1",
      count: instances.length,
      instances,
    },
  });
});

export const syncInstances = asyncHandler(async (req, res) => {
  const instances = await listEc2Instances();

  if (instances.length) {
    await Resource.bulkWrite(
      instances.map((instance) => ({
        updateOne: {
          filter: { userId: req.user.id, instanceId: instance.instanceId },
          update: {
            $set: {
              name: instance.name,
              provider: "AWS",
              region: instance.region,
              instanceType: instance.instanceType,
              instanceState: instance.state,
              availabilityZone: instance.availabilityZone,
              publicIp: instance.publicIp || "",
              privateIp: instance.privateIp || "",
              status: toResourceStatus(instance.state),
            },
            $setOnInsert: { cpuUsage: 0 },
            $unset: { memoryUsage: "" },
          },
          upsert: true,
        },
      })),
      { ordered: false },
    );
  }

  return res.json({
    success: true,
    message: "EC2 inventory synchronized",
    data: { count: instances.length, instances },
  });
});
