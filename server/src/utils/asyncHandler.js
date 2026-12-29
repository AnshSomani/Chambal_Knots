/**
 * Wraps an async Express route handler so rejected promises
 * are forwarded cleanly to centralized error middleware.
 */
export function asyncHandler(fn) {
  return function wrappedAsyncHandler(req, res, next) {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}
