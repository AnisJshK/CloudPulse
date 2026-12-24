import mongoose from "mongoose";

const resourceSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    name: {
      type: String,
      required: [true, "Resource name is required"],
      trim: true,
      minlength: 2,
      maxlength: 100,
    },
    provider: {
      type: String,
      required: [true, "Provider is required"],
      enum: ["AWS", "Azure", "GCP"],
    },
    region: {
      type: String,
      trim: true,
      maxlength: 100,
      default: "",
    },
    instanceType: {
      type: String,
      trim: true,
      maxlength: 100,
      default: "",
    },
    instanceId: {
      type: String,
      trim: true,
      default: undefined,
    },
    instanceState: {
      type: String,
      trim: true,
      default: "",
    },
    availabilityZone: {
      type: String,
      trim: true,
      default: "",
    },
    publicIp: {
      type: String,
      trim: true,
      default: "",
    },
    privateIp: {
      type: String,
      trim: true,
      default: "",
    },
    status: {
      type: String,
      enum: ["Running", "Stopped", "Error"],
      default: "Running",
    },
    cpuUsage: {
      type: Number,
      min: 0,
      max: 100,
      default: 0,
    },
    memoryUsage: {
      type: Number,
      min: 0,
      max: 100,
      default: undefined,
    },
  },
  { timestamps: true },
);

resourceSchema.index({ userId: 1, name: 1 });
resourceSchema.index({ userId: 1, provider: 1, status: 1 });
resourceSchema.index(
  { userId: 1, instanceId: 1 },
  {
    unique: true,
    partialFilterExpression: { instanceId: { $type: "string" } },
  },
);

const Resource =
  mongoose.models.Resource || mongoose.model("Resource", resourceSchema);

export default Resource;
