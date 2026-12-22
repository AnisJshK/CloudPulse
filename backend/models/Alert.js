import mongoose from "mongoose";

const alertSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    resourceId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Resource",
      required: true,
      index: true,
    },
    type: {
      type: String,
      enum: ["high_cpu", "high_memory", "resource_error"],
      required: true,
    },
    severity: {
      type: String,
      enum: ["warning", "critical"],
      required: true,
    },
    message: {
      type: String,
      required: [true, "Alert message is required"],
      trim: true,
      maxlength: 500,
    },
    isRead: {
      type: Boolean,
      default: false,
      index: true,
    },
  },
  { timestamps: true },
);

alertSchema.index({ userId: 1, isRead: 1, createdAt: -1 });
alertSchema.index({ resourceId: 1, type: 1, isRead: 1 });

const Alert = mongoose.models.Alert || mongoose.model("Alert", alertSchema);

export default Alert;
