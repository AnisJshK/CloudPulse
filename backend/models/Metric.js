import mongoose from "mongoose";

const metricSchema = new mongoose.Schema(
  {
    resourceId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Resource",
      required: true,
      index: true,
    },
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    cpuUsage: {
      type: Number,
      required: true,
      min: 0,
      max: 100,
    },
    memoryUsage: {
      type: Number,
      required: true,
      min: 0,
      max: 100,
    },
    timestamp: {
      type: Date,
      default: Date.now,
      index: true,
    },
  },
  { timestamps: false },
);

metricSchema.index({ resourceId: 1, timestamp: -1 });
metricSchema.index({ userId: 1, timestamp: -1 });

const Metric =
  mongoose.models.Metric || mongoose.model("Metric", metricSchema);

export default Metric;
