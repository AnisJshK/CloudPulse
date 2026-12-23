import mongoose from "mongoose";

const metricSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    instanceId: {
      type: String,
      required: true,
      trim: true,
    },
    region: {
      type: String,
      required: true,
      trim: true,
    },
    cpuUsage: {
      type: Number,
      required: true,
      min: 0,
      max: 100,
    },
    timestamp: {
      type: Date,
      required: true,
      index: true,
    },
  },
  { timestamps: false },
);

metricSchema.index({ userId: 1, instanceId: 1, timestamp: -1 }, { unique: true });

const Metric =
  mongoose.models.Metric || mongoose.model("Metric", metricSchema);

export default Metric;
