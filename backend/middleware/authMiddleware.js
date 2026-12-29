import { findActiveSessionUser } from "../repositories/sessionRepository.js";
import { isOriginAllowed } from "../utils/originPolicy.js";
import { clearSessionCookie, getSessionCookie } from "../utils/sessionCookie.js";

const protect = async (req, res, next) => {
  try {
    // User/session and library data must be revalidated rather than served by a browser cache.
    res.setHeader("Cache-Control", "no-store");
    const authHeader = req.headers.authorization ?? "";

    const hasBearerToken = authHeader.startsWith("Bearer ");
    const token = hasBearerToken ? authHeader.slice(7) : getSessionCookie(req);
    const sessionSource = hasBearerToken ? "bearer" : token ? "cookie" : "none";

    if (!token) {
      res.status(401);
      throw new Error("Authorization token is required");
    }

    if (
      sessionSource === "cookie" &&
      !["GET", "HEAD", "OPTIONS"].includes(req.method.toUpperCase()) &&
      !isOriginAllowed(req.get("origin"))
    ) {
      res.status(403);
      const error = new Error("Origin is not allowed for this request");
      error.code = "CSRF_REJECTED";
      throw error;
    }

    const user = await findActiveSessionUser(token);

    if (!user) {
      res.status(401);
      if (sessionSource === "cookie") clearSessionCookie(res);
      throw new Error("Your session has ended. Sign in again.");
    }

    req.user = user;
    req.sessionToken = token;
    req.sessionSource = sessionSource;

    next();
  } catch (error) {
    // Rejections above set their own status. Anything else is a server fault, such
    // as the database being unreachable, and must not look like a signed-out user.
    if (res.statusCode < 400) res.status(503);

    next(error);
  }
};

export default protect;
