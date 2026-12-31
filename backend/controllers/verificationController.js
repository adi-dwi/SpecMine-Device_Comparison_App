import {
  CODE_MINUTES,
  confirmVerification,
  createVerification,
  deleteVerification,
  findVerification,
  MAX_SENDS,
  renewVerification,
  RESEND_SECONDS,
} from "../repositories/verificationRepository.js";
import { sendData } from "../utils/apiResponse.js";
import { createHitCounter } from "../utils/hitCounter.js";
import { areEmailCodesOn, sendCodeEmail } from "../utils/mailer.js";
import { formatUserResponse, startSession } from "../utils/startSession.js";
import { validateCodePayload, validateUuid } from "../validators/requestValidators.js";

const MAX_EMAILS_PER_HOUR = 6;
const sentEmails = createHitCounter({ windowMs: 60 * 60_000 });

const fail = (status, code, message) => {
  const error = new Error(message);
  error.status = status;
  error.code = code;
  return error;
};

// Stops the form from being used to flood someone else's inbox.
const countEmail = (email) => {
  if (sentEmails.hit(email).count > MAX_EMAILS_PER_HOUR) {
    throw fail(429, "RATE_LIMITED", "Too many codes were sent to this address. Try again in an hour.");
  }
};

const deliver = async (req, email, code) => {
  try {
    await sendCodeEmail(email, code, CODE_MINUTES);
  } catch (error) {
    console.error(JSON.stringify({ level: "error", event: "email_not_sent", requestId: req.requestId, message: error.message }));
    // A 4xx keeps this message; the error handler replaces the text of 5xx answers.
    throw fail(424, "EMAIL_NOT_SENT", "We couldn't send the email. Please try again in a few minutes.");
  }
};

const startVerification = async (req, details) => {
  countEmail(details.email);
  const { id, code } = await createVerification(details);
  try {
    await deliver(req, details.email, code);
  } catch (error) {
    await deleteVerification(id).catch(() => {});
    throw error;
  }
  return { id, email: details.email, resendAfterSeconds: RESEND_SECONDS, codeMinutes: CODE_MINUTES };
};

const requestVerification = async (req, res, next) => {
  try {
    if (!areEmailCodesOn()) throw fail(409, "CONFLICT", "Email codes are switched off");
    if (req.user.emailVerified) throw fail(409, "CONFLICT", "Your email address is already verified");
    const verification = await startVerification(req, { purpose: "verify", email: req.user.email, userId: req.user.id });
    sendData(res, 202, { verification });
  } catch (error) { next(error); }
};

const resendCode = async (req, res, next) => {
  try {
    const id = validateUuid(req.body?.verificationId, "Verification ID");
    const pending = await findVerification(id);
    if (!pending) throw fail(410, "CODE_EXPIRED", "This request has ended. Please start again.");
    if (pending.sendCount >= MAX_SENDS) throw fail(429, "RATE_LIMITED", "No more codes can be sent for this request. Please start again.");
    if (pending.waitSeconds > 0) throw fail(429, "RATE_LIMITED", `Wait ${pending.waitSeconds} seconds before asking for another code.`);

    countEmail(pending.email);
    const renewed = await renewVerification(id);
    if (!renewed) throw fail(429, "RATE_LIMITED", "A code was just sent. Please check your email.");
    await deliver(req, renewed.email, renewed.code);
    sendData(res, 200, { resendAfterSeconds: RESEND_SECONDS });
  } catch (error) { next(error); }
};

// The verification ID is known only to the browser that started the request, so a
// code can't be used to finish a request that someone else started.
const confirmCode = async (req, res, next) => {
  try {
    const { verificationId, code } = validateCodePayload(req.body);
    const result = await confirmVerification(verificationId, code);

    if (result.status === "expired") {
      throw fail(410, "CODE_EXPIRED", "This code no longer works. Ask for a new one.");
    }
    if (result.status === "wrong") {
      throw fail(400, "WRONG_CODE", result.attemptsLeft > 0
        ? "That code isn't right. Check the email and try again."
        : "Too many wrong codes. Ask for a new one.");
    }

    if (result.purpose === "register") await startSession(req, res, 201, result.user);
    else sendData(res, 200, { user: formatUserResponse(result.user) });
  } catch (error) { next(error); }
};

export { confirmCode, requestVerification, resendCode, startVerification };
