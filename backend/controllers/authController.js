import {
  createUser,
  findUserByEmail,
  findUserById,
  replacePasswordHash,
  updatePasswordAndRevokeSessions,
  updateUser,
} from "../repositories/userRepository.js";
import { hashPassword, needsRehash, UNKNOWN_USER_HASH, verifyPassword } from "../utils/passwords.js";
import { createSession, listActiveSessions, revokeOtherSessions, revokeSession } from "../repositories/sessionRepository.js";
import {
  validateLoginPayload,
  validatePasswordChangePayload,
  validateProfilePayload,
  validateRegisterPayload,
} from "../validators/requestValidators.js";
import { sendData } from "../utils/apiResponse.js";
import { createPasswordAttempts } from "../utils/passwordAttempts.js";
import { clearSessionCookie, getSessionCookie, setSessionCookie } from "../utils/sessionCookie.js";

// Kept apart so that wrong guesses on the login page can't stop someone who is
// already signed in from changing their password.
const loginAttempts = createPasswordAttempts();
const confirmAttempts = createPasswordAttempts();

const formatUserResponse = (user) => ({
  id: user.id,
  name: user.name,
  email: user.email,
  createdAt: user.createdAt,
});

const sendAuthResponse = async (req, res, status, user) => {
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

// Moves an older hash to the current cost settings while the password is at hand.
// The sign-in itself has succeeded, so a failure here is only logged.
const upgradePasswordHash = async (req, user, password) => {
  if (!needsRehash(user.passwordHash)) return;
  try {
    await replacePasswordHash(user.id, user.passwordHash, await hashPassword(password));
  } catch (error) {
    console.error(JSON.stringify({ level: "error", event: "password_rehash_failed", requestId: req.requestId, message: error.message }));
  }
};

// Asks a signed-in user for their password again before a sensitive change.
const confirmPassword = async (req, res, password) => {
  confirmAttempts.start(req.user.id, res);
  const user = await findUserById(req.user.id);
  if (!user) {
    res.status(404);
    throw new Error("User not found");
  }
  if (!(await verifyPassword(password, user.passwordHash))) {
    res.status(401);
    throw new Error("Current password is incorrect");
  }
  confirmAttempts.clear(req.user.id);
};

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
    loginAttempts.start(email, res);

    const user = await findUserByEmail(email);
    const isPasswordValid = await verifyPassword(password, user?.passwordHash ?? UNKNOWN_USER_HASH);

    if (!user || !isPasswordValid) {
      // Older hashes are cheaper to check. The extra check keeps a wrong password
      // from being refused sooner than an unknown email.
      if (user && needsRehash(user.passwordHash)) await verifyPassword(password, UNKNOWN_USER_HASH);
      res.status(401);
      throw new Error("Invalid email or password");
    }

    loginAttempts.clear(email);
    await upgradePasswordHash(req, user, password);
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
    const { name, email, currentPassword } = validateProfilePayload(req.body);

    // The email address is what signs a person in, so a borrowed session alone
    // must not be enough to change it.
    if (email !== undefined && email !== req.user.email) {
      if (!currentPassword) {
        res.status(400);
        throw new Error("Enter your current password to change your email address");
      }
      await confirmPassword(req, res, currentPassword);
    }

    const user = await updateUser(req.user.id, { name, email });

    sendData(res, 200, { user: formatUserResponse(user) });
  } catch (error) {
    next(error);
  }
};

const changePassword = async (req, res, next) => {
  try {
    const { currentPassword, newPassword } = validatePasswordChangePayload(req.body, req.user);
    await confirmPassword(req, res, currentPassword);

    const newPasswordHash = await hashPassword(newPassword);
    const updatedUser = await updatePasswordAndRevokeSessions(req.user.id, newPasswordHash);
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

const getSessions = async (req, res, next) => {
  try {
    sendData(res, 200, { sessions: await listActiveSessions(req.user.id, req.sessionToken) });
  } catch (error) { next(error); }
};

const endOtherSessions = async (req, res, next) => {
  try {
    await revokeOtherSessions(req.user.id, req.sessionToken);
    res.status(204).end();
  } catch (error) { next(error); }
};

export {
  changePassword,
  endOtherSessions,
  getCurrentUser,
  getSessions,
  loginUser,
  logoutUser,
  registerUser,
  updateProfile,
};
