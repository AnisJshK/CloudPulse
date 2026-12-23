import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import User from "../models/User.js";
import AppError from "../utils/AppError.js";
import asyncHandler from "../utils/asyncHandler.js";

const cookieOptions = () => ({
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax",
  maxAge: 7 * 24 * 60 * 60 * 1000,
});

const createSession = (user, res) => {
  const token = jwt.sign({ sub: user.id }, process.env.JWT_SECRET, { expiresIn: "7d" });
  res.cookie("token", token, cookieOptions());
};

export const register = asyncHandler(async (req, res) => {
  const { name, email, password } = req.body;
  const normalizedEmail = email.toLowerCase();
  if (await User.exists({ email: normalizedEmail })) {
    throw new AppError("An account with this email already exists", 409);
  }

  const hashedPassword = await bcrypt.hash(password, 12);
  const user = await User.create({ name, email: normalizedEmail, password: hashedPassword });
  createSession(user, res);
  return res.status(201).json({
    success: true,
    data: { user: { id: user.id, name: user.name, email: user.email } },
  });
});

export const login = asyncHandler(async (req, res) => {
  const user = await User.findOne({ email: req.body.email.toLowerCase() }).select("+password");
  if (!user || !(await bcrypt.compare(req.body.password, user.password))) {
    throw new AppError("Email or password is incorrect", 401);
  }

  createSession(user, res);
  return res.json({
    success: true,
    data: { user: { id: user.id, name: user.name, email: user.email } },
  });
});

export const logout = (req, res) => {
  res.clearCookie("token", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
  });
  return res.json({ success: true, message: "Logged out" });
};

export const me = (req, res) =>
  res.json({
    success: true,
    data: { user: { id: req.user.id, name: req.user.name, email: req.user.email } },
  });
