import mongoose from "mongoose";
import AppError from "../utils/AppError.js";

const validateResourceId = (req, res, next) => {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return next(new AppError("Invalid resource ID", 400));
  }
  return next();
};

export default validateResourceId;
