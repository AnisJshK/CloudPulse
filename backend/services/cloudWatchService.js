import { GetMetricDataCommand } from "@aws-sdk/client-cloudwatch";
import { cloudWatchClient, awsRegion } from "../config/aws.js";
import AppError from "../utils/AppError.js";

const permissionErrors = new Set([
  "AccessDenied",
  "AccessDeniedException",
  "UnauthorizedOperation",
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
      "AWS denied CloudWatch metric access. Check the IAM permission cloudwatch:GetMetricData.",
      403,
    );
  }
  if (["InvalidClientTokenId", "UnrecognizedClientException"].includes(code)) {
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
  return new AppError("Unable to retrieve EC2 CPU metrics from CloudWatch right now.", 502);
};

export const getCpuMetrics = async (
  instances,
  {
    client = cloudWatchClient,
    region = awsRegion,
    endTime = new Date(),
  } = {},
) => {
  if (!instances.length) return [];

  const end = new Date(endTime);
  const start = new Date(end.getTime() - 15 * 60 * 1000);
  const queries = instances.map((instance, index) => ({
    Id: `cpu_${index}`,
    MetricStat: {
      Metric: {
        Namespace: "AWS/EC2",
        MetricName: "CPUUtilization",
        Dimensions: [{ Name: "InstanceId", Value: instance.instanceId }],
      },
      Period: 300,
      Stat: "Average",
    },
    ReturnData: true,
  }));

  const readings = [];
  let nextToken;

  try {
    do {
      const response = await client.send(new GetMetricDataCommand({
        MetricDataQueries: queries,
        StartTime: start,
        EndTime: end,
        ...(nextToken ? { NextToken: nextToken } : {}),
      }));

      for (const result of response.MetricDataResults || []) {
        const match = /^cpu_(\d+)$/.exec(result.Id || "");
        const instance = match ? instances[Number(match[1])] : null;
        if (!instance) continue;

        (result.Timestamps || []).forEach((timestamp, index) => {
          const cpuUsage = result.Values?.[index];
          if (Number.isFinite(cpuUsage)) {
            readings.push({
              instanceId: instance.instanceId,
              region: instance.region || region,
              cpuUsage,
              timestamp,
            });
          }
        });
      }
      nextToken = response.NextToken;
    } while (nextToken);
  } catch (error) {
    throw toPublicAwsError(error);
  }

  return readings;
};
