import { z } from "zod";

const envSchema = z.object({
  PORT: z.coerce.number().int().positive().default(5000),
  MONGO_URI: z.string().min(1, "MONGO_URI is required"),
  JWT_SECRET: z.string().min(32, "JWT_SECRET must be at least 32 characters"),
  CLIENT_URL: z.string().url("CLIENT_URL must be a valid URL").default("http://localhost:5173"),
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  AWS_REGION: z.string().trim().min(1, "AWS_REGION cannot be empty").default("us-east-1"),
  AWS_OWNER_EMAIL: z.string().trim().email().or(z.literal("")).default(""),
});

export const validateEnv = () => {
  const result = envSchema.safeParse(process.env);

  if (!result.success) {
    const messages = result.error.issues.map((issue) => issue.message);
    throw new Error(`Invalid environment configuration: ${messages.join(", ")}`);
  }

  process.env.PORT = String(result.data.PORT);
  process.env.AWS_REGION = result.data.AWS_REGION;
  process.env.AWS_OWNER_EMAIL = result.data.AWS_OWNER_EMAIL.toLowerCase();
};
