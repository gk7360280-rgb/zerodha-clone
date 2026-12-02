const Joi = require("joi");
const AppError = require("../utils/AppError");

const validate = (schema, source = "body") => (req, res, next) => {
  const { error, value } = schema.validate(req[source], { abortEarly: false, stripUnknown: true, convert: true });
  if (error) {
    return next(new AppError(400, error.details.map((d) => d.message.replace(/"/g, "")).join(", ")));
  }
  req[source] = value;
  next();
};

const schemas = {
  signup: Joi.object({
    name: Joi.string().trim().min(2).max(60).required(),
    email: Joi.string().trim().email().required(),
    password: Joi.string().min(6).max(128).required(),
  }),
  login: Joi.object({
    email: Joi.string().trim().email().required(),
    password: Joi.string().required(),
  }),
  order: Joi.object({
    symbol: Joi.string().trim().uppercase().max(20).required(),
    side: Joi.string().valid("BUY", "SELL").required(),
    orderType: Joi.string().valid("MARKET", "LIMIT").default("MARKET"),
    product: Joi.string().valid("CNC", "MIS").default("CNC"),
    qty: Joi.number().integer().min(1).max(100000).required(),
    limitPrice: Joi.when("orderType", {
      is: "LIMIT",
      then: Joi.number().positive().precision(2).required(),
      otherwise: Joi.any().strip(),
    }),
  }),
  watchlistAdd: Joi.object({
    symbol: Joi.string().trim().uppercase().max(20).required(),
  }),
  funds: Joi.object({
    amount: Joi.number().positive().max(10000000).precision(2).required(),
  }),
};

module.exports = { validate, schemas };
