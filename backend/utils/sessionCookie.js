const SESSION_COOKIE_NAME = "auth_session";
const SESSION_MAX_AGE_SECONDS = 7 * 24 * 60 * 60;

const getSessionCookie = (req) => {
  const cookieHeader = req.headers.cookie;
  if (typeof cookieHeader !== "string") return "";

  for (const part of cookieHeader.split(";")) {
    const separator = part.indexOf("=");
    if (separator < 0 || part.slice(0, separator).trim() !== SESSION_COOKIE_NAME) continue;

    try {
      return decodeURIComponent(part.slice(separator + 1).trim());
    } catch {
      return "";
    }
  }

  return "";
};

const sessionCookieAttributes = () => {
  const isProduction = String(process.env.NODE_ENV).toLowerCase() === "production";
  return [
    `${SESSION_COOKIE_NAME}=`,
    "Path=/api",
    "HttpOnly",
    `SameSite=${isProduction ? "None" : "Lax"}`,
    ...(isProduction ? ["Secure", "Partitioned"] : []),
  ];
};

const setSessionCookie = (res, token) => {
  const attributes = sessionCookieAttributes();
  attributes[0] = `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}`;
  attributes.push(`Max-Age=${SESSION_MAX_AGE_SECONDS}`);
  res.setHeader("Set-Cookie", attributes.join("; "));
};

const clearSessionCookie = (res) => {
  const attributes = sessionCookieAttributes();
  attributes.push("Max-Age=0", "Expires=Thu, 01 Jan 1970 00:00:00 GMT");
  res.setHeader("Set-Cookie", attributes.join("; "));
};

export { clearSessionCookie, getSessionCookie, setSessionCookie };
