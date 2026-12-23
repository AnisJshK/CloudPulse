import { z } from "zod";

const resourceFields = {
  name: z.string().trim().min(2).max(100),
  provider: z.enum(["AWS", "Azure", "GCP"]),
  region: z.string().trim().max(100).default(""),
  instanceType: z.string().trim().max(100).default(""),
  status: z.enum(["Running", "Stopped", "Error"]).default("Running"),
  cpuUsage: z.coerce.number().min(0).max(100).default(0),
  memoryUsage: z.coerce.number().min(0).max(100).default(0),
};

export const createResourceSchema = z.object(resourceFields);
export const updateResourceSchema = z.object({
  name: resourceFields.name.optional(),
  provider: resourceFields.provider.optional(),
  region: resourceFields.region.optional(),
  instanceType: resourceFields.instanceType.optional(),
  status: resourceFields.status.optional(),
  cpuUsage: resourceFields.cpuUsage.optional(),
  memoryUsage: resourceFields.memoryUsage.optional(),
}).refine((value) => Object.keys(value).length > 0, {
  message: "At least one field is required",
});
export const updateStatusSchema = z.object({
  status: z.enum(["Running", "Stopped", "Error"]),
});
export const resourceQuerySchema = z.object({
  search: z.string().trim().max(100).optional(),
  provider: z.enum(["AWS", "Azure", "GCP"]).optional(),
  status: z.enum(["Running", "Stopped", "Error"]).optional(),
});
