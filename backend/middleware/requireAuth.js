import jwt from "jsonwebtoken";
import User from "../models/User.js";
import AppError from "../utils/AppError.js";
import asyncHandler from "../utils/asyncHandler.js";

const requireAuth = asyncHandler(async (req, res, next) => {
  const token = req.cookies.token;
  if (!token) {
    throw new AppError("Authentication required", 401);
  }

  let payload;
  try {
    payload = jwt.verify(token, process.env.JWT_SECRET);
  } catch {
    throw new AppError("Invalid or expired session", 401);
  }

  const user = await User.findById(payload.sub);
  if (!user) {
    throw new AppError("Authentication required", 401);
  }

  req.user = user;
  return next();
});

export default requireAuth;
