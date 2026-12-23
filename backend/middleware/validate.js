import AppError from "../utils/AppError.js";

const validate = (schema, source = "body") => (req, res, next) => {
  const result = schema.safeParse(req[source]);
  if (!result.success) {
    return next(new AppError(result.error.issues.map((issue) => issue.message).join(", "), 400));
  }

  if (source === "query") {
    req.validatedQuery = result.data;
  } else {
    req[source] = result.data;
  }
  return next();
};

export default validate;
