import { z } from "zod";

export const metricQuerySchema = z.object({
  instanceId: z.string().trim().regex(/^i-[a-fA-F0-9]+$/).optional(),
  limit: z.coerce.number().int().min(1).max(500).default(100),
});
