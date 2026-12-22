import mongoose from "mongoose";

const activitySchema = new mongoose.Schema(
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
      default: null,
      index: true,
    },
    action: {
      type: String,
      required: [true, "Activity action is required"],
      trim: true,
      maxlength: 100,
    },
    description: {
      type: String,
      required: [true, "Activity description is required"],
      trim: true,
      maxlength: 500,
    },
  },
  { timestamps: true },
);

activitySchema.index({ userId: 1, createdAt: -1 });

const Activity =
  mongoose.models.Activity || mongoose.model("Activity", activitySchema);

export default Activity;
