const DEFAULT_API_URL = "https://api.brevo.com/v3/smtp/email";
const TIMEOUT_MS = 10_000;

// Off unless switched on, so registering works without an email service.
const areEmailCodesOn = () => String(process.env.EMAIL_CODES ?? "").trim().toLowerCase() === "on";

const isProduction = () => String(process.env.NODE_ENV).toLowerCase() === "production";

const mailError = (detail) => {
  const error = new Error(`Email was not sent: ${detail}`);
  error.status = 502;
  error.code = "EMAIL_NOT_SENT";
  return error;
};

const sendMail = async ({ to, subject, text, html }) => {
  const apiKey = process.env.BREVO_API_KEY?.trim();
  const from = process.env.EMAIL_FROM?.trim();

  if (!apiKey || !from) {
    if (isProduction()) throw mailError("BREVO_API_KEY and EMAIL_FROM must be set");
    console.info(`No email service is set up. Email to ${to}: ${text}`);
    return;
  }

  let response;
  try {
    response = await fetch(process.env.BREVO_API_URL?.trim() || DEFAULT_API_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json", "api-key": apiKey },
      body: JSON.stringify({
        sender: { name: "SpecMine", email: from },
        to: [{ email: to }],
        subject,
        textContent: text,
        htmlContent: html,
      }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch (error) {
    throw mailError(error.message);
  }

  if (!response.ok) {
    const { code = "unknown" } = await response.json().catch(() => ({}));
    throw mailError(`service answered ${response.status} (${code})`);
  }
};

const sendCodeEmail = (to, code, minutes) => sendMail({
  to,
  subject: `${code} is your SpecMine code`,
  text: `Your SpecMine code is ${code}. It works for ${minutes} minutes. If you didn't ask for it, you can ignore this email.`,
  html: `<div style="font-family:Arial,sans-serif;color:#0f172a;max-width:420px">
<h2 style="color:#0284c7">SpecMine</h2>
<p>Enter this code to confirm your email address:</p>
<p style="font-size:30px;font-weight:bold;letter-spacing:6px">${code}</p>
<p style="color:#475569">It works for ${minutes} minutes. If you didn't ask for it, you can ignore this email.</p>
</div>`,
});

export { areEmailCodesOn, sendCodeEmail };
