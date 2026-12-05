import { validationResult } from 'express-validator';
import ApiError from '../utils/ApiError.js';

export const validate = (req, _res, next) => {
  const result = validationResult(req);
  if (!result.isEmpty()) {
    const errors = result.array().map((item) => ({
      field: item.path,
      message: item.msg,
    }));
    return next(new ApiError(400, errors[0].message, errors));
  }
  next();
};
