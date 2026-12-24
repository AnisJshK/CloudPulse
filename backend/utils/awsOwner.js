import User from "../models/User.js";
import AppError from "./AppError.js";

export const configuredAwsOwnerEmail = () =>
  process.env.AWS_OWNER_EMAIL?.trim().toLowerCase() || "";

export const isAwsOwner = (user) =>
  Boolean(configuredAwsOwnerEmail())
  && user?.email?.trim().toLowerCase() === configuredAwsOwnerEmail();

export const requireConfiguredAwsOwner = (user) => {
  if (!configuredAwsOwnerEmail()) {
    throw new AppError("AWS_OWNER_EMAIL is not configured on the backend.", 503);
  }
  if (!isAwsOwner(user)) {
    throw new AppError("Only the configured AWS owner can access AWS monitoring.", 403);
  }
};

export const getConfiguredAwsOwner = async () => {
  const email = configuredAwsOwnerEmail();
  if (!email) {
    throw new AppError("AWS_OWNER_EMAIL is not configured on the backend.", 503);
  }

  const owner = await User.findOne({ email });
  if (!owner) {
    throw new AppError("The configured AWS owner does not have an application account yet.", 503);
  }
  return owner;
};
