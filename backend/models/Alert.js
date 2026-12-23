import mongoose from "mongoose";

const alertSchema = new mongoose.Schema(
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
    type: {
      type: String,
      enum: ["HIGH_CPU", "CRITICAL_CPU", "INSTANCE_STOPPED", "MONITORING_FAILURE"],
      required: true,
    },
    message: {
      type: String,
      required: true,
      trim: true,
      maxlength: 500,
    },
    severity: {
      type: String,
      enum: ["WARNING", "CRITICAL"],
      required: true,
    },
    status: {
      type: String,
      enum: ["ACTIVE", "ACKNOWLEDGED", "RESOLVED"],
      default: "ACTIVE",
      required: true,
    },
    activeKey: {
      type: String,
      select: false,
    },
  },
  { timestamps: true },
);

alertSchema.index({ userId: 1, status: 1, createdAt: -1 });
alertSchema.index({ activeKey: 1 }, { unique: true, sparse: true });

const Alert = mongoose.models.Alert || mongoose.model("Alert", alertSchema);

export default Alert;
