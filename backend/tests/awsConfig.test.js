import { cloudWatchClient, ec2Client, awsRegion } from "../config/aws.js";

describe("AWS client configuration", () => {
  test("uses the configured region for EC2 and CloudWatch clients", async () => {
    expect(awsRegion).toBeTruthy();
    await expect(ec2Client.config.region()).resolves.toBe(awsRegion);
    await expect(cloudWatchClient.config.region()).resolves.toBe(awsRegion);
  });
});
