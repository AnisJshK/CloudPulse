import AppError from "../utils/AppError.js";

export const notFound = (req, res, next) => {
  next(new AppError("Route not found", 404));
};

export const errorHandler = (error, req, res, next) => {
  let statusCode = error.statusCode || 500;
  let message = error.message || "Internal server error";

  if (error.code === 11000) {
    statusCode = 409;
    message = "An account with this email already exists";
  } else if (error.name === "ValidationError") {
    statusCode = 400;
    message = error.message;
  } else if (error.name === "CastError") {
    statusCode = 400;
    message = "Invalid resource ID";
  }

  const response = { success: false, message };
  if (process.env.NODE_ENV !== "production" && error instanceof AppError === false) {
    response.stack = error.stack;
  }

  return res.status(statusCode).json(response);
};
