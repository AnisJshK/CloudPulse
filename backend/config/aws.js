import { CloudWatchClient } from "@aws-sdk/client-cloudwatch";
import { EC2Client } from "@aws-sdk/client-ec2";

const region = process.env.AWS_REGION || "us-east-1";

export const ec2Client = new EC2Client({ region });
export const cloudWatchClient = new CloudWatchClient({ region });
export { region as awsRegion };
