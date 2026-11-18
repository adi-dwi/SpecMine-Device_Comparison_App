import { createUser, findUserByEmail, updatePasswordAndRevokeSessions, updateUser } from "../repositories/userRepository.js";
import { hashPassword, verifyPassword } from "../utils/passwords.js";
import { createSession, revokeSession } from "../repositories/sessionRepository.js";
import {
  validateLoginPayload,
  validatePasswordChangePayload,
  validateProfilePayload,
  validateRegisterPayload,
} from "../validators/requestValidators.js";
import { sendData } from "../utils/apiResponse.js";
import { clearSessionCookie, setSessionCookie } from "../utils/sessionCookie.js";

const sendAuthResponse = async (req, res, status, user) => {
  const session = await createSession(user.id);
  setSessionCookie(res, session.token);
  const response = { expiresAt: session.expiresAt, user: {
    id: user.id,
    name: user.name,
    email: user.email,
    createdAt: user.createdAt,
  }};

  // Preserve the token response for existing clients. The new frontend opts into
  // cookie-only auth so the bearer token never enters JavaScript memory.
  if (req.get("x-session-mode") !== "cookie") response.token = session.token;
  sendData(res, status, response);
};

const formatUserResponse = (user) => ({
  id: user.id,
  name: user.name,
  email: user.email,
  createdAt: user.createdAt,
});

const registerUser = async (req, res, next) => {
  try {
    const { name, email, password } = validateRegisterPayload(req.body);

    const existingUser = await findUserByEmail(email);

    if (existingUser) {
      res.status(409);
      throw new Error("An account with this email already exists");
    }

    const passwordHash = await hashPassword(password);
    const user = await createUser({ name, email, passwordHash });

    await sendAuthResponse(req, res, 201, user);
  } catch (error) {
    next(error);
  }
};

const loginUser = async (req, res, next) => {
  try {
    const { email, password } = validateLoginPayload(req.body);

    const user = await findUserByEmail(email);

    if (!user) {
      res.status(401);
      throw new Error("Invalid email or password");
    }

    const isPasswordValid = await verifyPassword(password, user.passwordHash);

    if (!isPasswordValid) {
      res.status(401);
      throw new Error("Invalid email or password");
    }

    await sendAuthResponse(req, res, 200, user);
  } catch (error) {
    next(error);
  }
};

const getCurrentUser = async (req, res) => {
  sendData(res, 200, { user: req.user });
};

const updateProfile = async (req, res, next) => {
  try {
    const userId = req.user.id;
    const { name, email } = validateProfilePayload(req.body);

    const user = await updateUser(userId, { name, email });

    sendData(res, 200, { user: formatUserResponse(user) });
  } catch (error) {
    next(error);
  }
};

const changePassword = async (req, res, next) => {
  try {
    const userId = req.user.id;
    const { currentPassword, newPassword } = validatePasswordChangePayload(req.body);

    // Get full user with password hash
    const user = await findUserByEmail(req.user.email);
    if (!user) {
      res.status(404);
      throw new Error("User not found");
    }

    const isPasswordValid = await verifyPassword(currentPassword, user.passwordHash);

    if (!isPasswordValid) {
      res.status(401);
      throw new Error("Current password is incorrect");
    }

    const newPasswordHash = await hashPassword(newPassword);
    const updatedUser = await updatePasswordAndRevokeSessions(userId, newPasswordHash);
    if (!updatedUser) {
      const error = new Error("User not found");
      error.status = 404;
      throw error;
    }

    clearSessionCookie(res);
    sendData(res, 200, { user: formatUserResponse(updatedUser) });
  } catch (error) {
    next(error);
  }
};

const logoutUser = async (req, res, next) => {
  try {
    await revokeSession(req.sessionToken);
    clearSessionCookie(res);
    res.status(204).end();
  } catch (error) { next(error); }
};

export { getCurrentUser, loginUser, logoutUser, registerUser, updateProfile, changePassword };
