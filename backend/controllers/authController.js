import {
  createUser,
  findUserByEmail,
  findUserById,
  replacePasswordHash,
  updatePasswordAndRevokeSessions,
  updateUser,
} from "../repositories/userRepository.js";
import { hashPassword, LEGACY_SHORTFALL_HASH, needsRehash, UNKNOWN_USER_HASH, verifyPassword } from "../utils/passwords.js";
import { listActiveSessions, revokeOtherSessions, revokeSession } from "../repositories/sessionRepository.js";
import {
  validateLoginPayload,
  validatePasswordChangePayload,
  validateProfilePayload,
  validateRegisterPayload,
} from "../validators/requestValidators.js";
import { sendData } from "../utils/apiResponse.js";
import { areEmailCodesOn } from "../utils/mailer.js";
import { createPasswordAttempts } from "../utils/passwordAttempts.js";
import { clearSessionCookie } from "../utils/sessionCookie.js";
import { formatUserResponse, startSession } from "../utils/startSession.js";
import { startVerification } from "./verificationController.js";

// Kept apart so that wrong guesses on the login page can't stop someone who is
// already signed in from changing their password.
const loginAttempts = createPasswordAttempts();
const confirmAttempts = createPasswordAttempts();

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

    if (!areEmailCodesOn()) {
      await startSession(req, res, 201, await createUser({ name, email, passwordHash }));
      return;
    }

    // The account is created once the code sent to this address is entered.
    const verification = await startVerification(req, { purpose: "register", name, email, passwordHash });
    sendData(res, 202, { verification });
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
      // Older hashes are cheaper to check. The extra check makes a wrong password
      // take as long as an unknown email.
      if (user && needsRehash(user.passwordHash)) await verifyPassword(password, LEGACY_SHORTFALL_HASH);
      res.status(401);
      throw new Error("Invalid email or password");
    }

    loginAttempts.clear(email);
    await upgradePasswordHash(req, user, password);
    await startSession(req, res, 200, user);
  } catch (error) {
    next(error);
  }
};

const getCurrentUser = async (req, res) => {
  sendData(res, 200, { user: formatUserResponse(req.user) });
};

const updateProfile = async (req, res, next) => {
  try {
    const { name, email, currentPassword } = validateProfilePayload(req.body);

    // The email address is what signs a person in, so a borrowed session alone
    // must not be enough to change it.
    const isEmailChange = email !== undefined && email !== req.user.email;
    if (isEmailChange) {
      if (!currentPassword) {
        res.status(400);
        throw new Error("Enter your current password to change your email address");
      }
      await confirmPassword(req, res, currentPassword);
      if (await findUserByEmail(email)) {
        res.status(409);
        throw new Error("An account with this email already exists");
      }
    }

    // With codes on, the new address replaces the old one once its code is entered.
    const needsCode = isEmailChange && areEmailCodesOn();
    const verification = needsCode
      ? await startVerification(req, { purpose: "change", email, userId: req.user.id })
      : undefined;
    const user = await updateUser(req.user.id, { name, email: isEmailChange && !needsCode ? email : undefined });

    sendData(res, 200, { user: formatUserResponse(user), verification });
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
