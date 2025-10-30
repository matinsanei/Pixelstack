/**
 * Validation Middleware
 * Validates request data against Zod schemas
 */
export const validate = (schema) => async (req, res, next) => {
  try {
    const validated = await schema.parseAsync({
      body: req.body,
      query: req.query,
      params: req.params,
    });
    
    req.body = validated.body || req.body;
    req.query = validated.query || req.query;
    req.params = validated.params || req.params;
    
    next();
  } catch (error) {
    const validationError = new Error('Validation failed');
    validationError.statusCode = 400;
    validationError.details = error.errors || error.issues;
    next(validationError);
  }
};

export default validate;
