import { requireConfiguredAwsOwner } from "../utils/awsOwner.js";

const requireAwsOwner = (req, res, next) => {
  try {
    requireConfiguredAwsOwner(req.user);
    return next();
  } catch (error) {
    return next(error);
  }
};

export default requireAwsOwner;
