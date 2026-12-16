export const MUTATING_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

export function createOriginGuard(permittedOrigins) {
  return function requireAllowedOrigin(req, res, next) {
    if (!MUTATING_METHODS.has(req.method)) return next();
    const origin = req.get('origin');
    if (origin && permittedOrigins?.length && !permittedOrigins.includes(origin)) {
      return res.status(403).json({ error: 'Origin not allowed' });
    }
    next();
  };
}
