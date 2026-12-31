import { createSession, revokeSession } from "../repositories/sessionRepository.js";
import { sendData } from "./apiResponse.js";
import { areEmailCodesOn } from "./mailer.js";
import { getSessionCookie, setSessionCookie } from "./sessionCookie.js";

const formatUserResponse = (user) => ({
  id: user.id,
  name: user.name,
  email: user.email,
  createdAt: user.createdAt,
  emailVerified: user.emailVerified,
  canVerifyEmail: areEmailCodesOn() && !user.emailVerified,
});

const startSession = async (req, res, status, user) => {
  // The new session replaces the one this browser held, if any.
  const previousToken = getSessionCookie(req);
  if (previousToken) await revokeSession(previousToken);

  const session = await createSession(user.id);
  setSessionCookie(res, session.token);
  const response = { expiresAt: session.expiresAt, user: formatUserResponse(user) };

  // Preserve the token response for existing clients. The new frontend opts into
  // cookie-only auth so the bearer token never enters JavaScript memory.
  if (req.get("x-session-mode") !== "cookie") response.token = session.token;
  sendData(res, status, response);
};

export { formatUserResponse, startSession };
