import Alert from "../models/Alert.js";
import AppError from "../utils/AppError.js";
import asyncHandler from "../utils/asyncHandler.js";

export const listAlerts = asyncHandler(async (req, res) => {
  const alerts = await Alert.find({ userId: req.user.id })
    .sort({ createdAt: -1 });
  return res.json({ success: true, data: { count: alerts.length, alerts } });
});

export const acknowledgeAlert = asyncHandler(async (req, res) => {
  const alert = await Alert.findOneAndUpdate(
    { _id: req.params.id, userId: req.user.id, status: "ACTIVE" },
    { $set: { status: "ACKNOWLEDGED" } },
    { returnDocument: "after", runValidators: true },
  );
  if (alert) {
    return res.json({ success: true, data: { alert } });
  }

  const ownedAlert = await Alert.findOne({ _id: req.params.id, userId: req.user.id });
  if (!ownedAlert) throw new AppError("Alert not found", 404);
  if (ownedAlert.status === "ACKNOWLEDGED") {
    return res.json({ success: true, data: { alert: ownedAlert } });
  }
  throw new AppError("A resolved alert cannot be acknowledged", 409);
});

export const resolveAlert = asyncHandler(async (req, res) => {
  const alert = await Alert.findOneAndUpdate(
    {
      _id: req.params.id,
      userId: req.user.id,
      status: { $in: ["ACTIVE", "ACKNOWLEDGED"] },
    },
    {
      $set: { status: "RESOLVED" },
      $unset: { activeKey: 1 },
    },
    { returnDocument: "after", runValidators: true },
  );
  if (alert) {
    return res.json({ success: true, data: { alert } });
  }

  const ownedAlert = await Alert.findOne({ _id: req.params.id, userId: req.user.id });
  if (!ownedAlert) throw new AppError("Alert not found", 404);
  return res.json({ success: true, data: { alert: ownedAlert } });
});
