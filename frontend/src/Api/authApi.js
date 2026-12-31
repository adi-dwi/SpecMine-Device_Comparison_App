import { getApiUrl } from "./apiBase.js";

const parseJsonResponse = async (response) => {
  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    const error = new Error(data.message ?? "Authentication request failed");
    error.status = response.status;
    throw error;
  }

  return data.data ?? data;
};

const createAuthRequest = async (path, body, token, methodOverride) => {
  const headers = {
    "Content-Type": "application/json",
  };

  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  if (["/login", "/register", "/verification/confirm"].includes(path)) {
    headers["X-Session-Mode"] = "cookie";
  }

  const method = methodOverride ?? (body
    ? path === "/profile" || path === "/password"
      ? "PUT"
      : "POST"
    : "GET");

  const response = await fetch(getApiUrl(`/api/auth${path}`), {
    method,
    headers,
    credentials: "include",
    body: body ? JSON.stringify(body) : undefined,
  });

  return parseJsonResponse(response);
};

const verifyCookieSession = async () => {
  try {
    return await getCurrentUser();
  } catch (error) {
    if (error.status === 401) {
      throw new Error("The secure session cookie was blocked. Use a same-site frontend and API domain, then sign in again.");
    }
    throw error;
  }
};

// Signs the new user in, or answers with a verification when a code was emailed.
// The account then exists only after confirmRegistration.
const registerUser = async (payload) => {
  const data = await createAuthRequest("/register", payload);
  return data.verification ? data : verifyCookieSession();
};
const confirmCode = (payload) => createAuthRequest("/verification/confirm", payload);
const confirmRegistration = async (payload) => {
  await confirmCode(payload);
  return verifyCookieSession();
};
const requestEmailCode = () => createAuthRequest("/verification", {});
const resendCode = (payload) => createAuthRequest("/verification/resend", payload);
const loginUser = async (payload) => {
  await createAuthRequest("/login", payload);
  return verifyCookieSession();
};
const getCurrentUser = (token) => createAuthRequest("/me", null, token);
const updateProfile = (payload, token) => createAuthRequest("/profile", payload, token);
const changePassword = (payload, token) => createAuthRequest("/password", payload, token);
const logoutUser = (token) => createAuthRequest("/logout", {}, token);
const getSessions = () => createAuthRequest("/sessions");
const logoutOtherSessions = () => createAuthRequest("/sessions/others", null, undefined, "DELETE");

export {
  changePassword,
  confirmCode,
  confirmRegistration,
  getCurrentUser,
  getSessions,
  loginUser,
  logoutOtherSessions,
  logoutUser,
  registerUser,
  requestEmailCode,
  resendCode,
  updateProfile,
};
