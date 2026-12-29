/**
 * Express 5-safe Zod validator middleware.
 * Validates req.body, req.query, and/or req.params and stores parsed results
 * on req.validated (without mutating Express 5's read-only req.query getter).
 */
export function validate(schemas = {}) {
  return function validateMiddleware(req, _res, next) {
    req.validated = req.validated || {};

    try {
      if (schemas.params) {
        const result = schemas.params.safeParse(req.params);
        if (!result.success) return next(result.error);
        req.validated.params = result.data;
      }

      if (schemas.query) {
        const result = schemas.query.safeParse(req.query);
        if (!result.success) return next(result.error);
        req.validated.query = result.data;
      }

      if (schemas.body) {
        const result = schemas.body.safeParse(req.body ?? {});
        if (!result.success) return next(result.error);
        req.validated.body = result.data;
        req.body = result.data;
      }

      return next();
    } catch (err) {
      return next(err);
    }
  };
}
