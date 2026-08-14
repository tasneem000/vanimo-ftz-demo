/**
 * Central Express error middleware. Must be registered last in the pipeline.
 *
 * @param {Error & { status?: number, statusCode?: number }} err
 * @param {import('express').Request} _req
 * @param {import('express').Response} res
 * @param {import('express').NextFunction} next
 */
export function errorHandler(err, _req, res, next) {
  console.error(err?.stack || err);

  if (res.headersSent) {
    return next(err);
  }

  const status = Number(err?.status || err?.statusCode) || 500;
  const isProduction = process.env.NODE_ENV === 'production';
  const isServerError = status >= 500;

  let message = 'Internal Server Error';

  if (!isServerError && typeof err?.message === 'string' && err.message.trim()) {
    message = err.message;
  } else if (!isProduction && typeof err?.message === 'string' && err.message.trim()) {
    message = err.message;
  }

  return res.status(status).json({
    success: false,
    error: message,
  });
}

export default errorHandler;
