import { DescribeInstancesCommand } from "@aws-sdk/client-ec2";
import { ec2Client, awsRegion } from "../config/aws.js";
import AppError from "../utils/AppError.js";

const permissionErrors = new Set([
  "AccessDenied",
  "AccessDeniedException",
  "AuthFailure",
  "UnauthorizedOperation",
]);
const credentialErrors = new Set([
  "InvalidClientTokenId",
  "UnrecognizedClientException",
]);
const regionErrors = new Set([
  "AuthorizationHeaderMalformed",
  "EndpointResolutionError",
  "InvalidEndpoint",
  "InvalidRegion",
  "UnknownEndpoint",
]);

const toPublicAwsError = (error) => {
  const code = error.name || error.Code || error.code;

  if (code === "CredentialsProviderError") {
    return new AppError(
      "AWS credentials are unavailable. Configure an AWS profile or IAM role for the backend.",
      503,
    );
  }
  if (permissionErrors.has(code)) {
    return new AppError(
      "AWS denied EC2 instance discovery. Check the IAM permission ec2:DescribeInstances.",
      403,
    );
  }
  if (credentialErrors.has(code)) {
    return new AppError(
      "AWS rejected the configured credentials. Check the active AWS profile or role.",
      401,
    );
  }
  if (regionErrors.has(code)) {
    return new AppError(
      "AWS could not resolve the configured region. Check AWS_REGION.",
      400,
    );
  }

  return new AppError("Unable to retrieve EC2 instances from AWS right now.", 502);
};

const instanceName = (tags, instanceId) =>
  tags?.find((tag) => tag.Key === "Name")?.Value?.trim() || instanceId;

const normalizeInstance = (instance, region) => {
  const instanceId = instance.InstanceId;
  const state = instance.State?.Name || "unknown";

  return {
    instanceId,
    name: instanceName(instance.Tags, instanceId),
    instanceType: instance.InstanceType || "",
    availabilityZone: instance.Placement?.AvailabilityZone || "",
    region,
    state,
    publicIp: instance.PublicIpAddress || null,
    privateIp: instance.PrivateIpAddress || null,
  };
};

export const listEc2Instances = async (client = ec2Client, region = awsRegion) => {
  const instances = [];
  let nextToken;

  try {
    do {
      const response = await client.send(new DescribeInstancesCommand({
        ...(nextToken ? { NextToken: nextToken } : {}),
      }));

      for (const reservation of response.Reservations || []) {
        for (const instance of reservation.Instances || []) {
          if (instance.InstanceId) {
            instances.push(normalizeInstance(instance, region));
          }
        }
      }
      nextToken = response.NextToken;
    } while (nextToken);
  } catch (error) {
    throw toPublicAwsError(error);
  }

  return instances;
};

export const toResourceStatus = (instanceState) => {
  if (["running", "pending", "rebooting"].includes(instanceState)) return "Running";
  if (["stopped", "stopping", "shutting-down"].includes(instanceState)) return "Stopped";
  return "Error";
};
