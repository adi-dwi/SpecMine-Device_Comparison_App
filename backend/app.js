import "dotenv/config";
import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import { pathToFileURL } from "url";
import deviceRoutes from "../backend/routes/deviceRoutes.js";
import authRoutes from "../backend/routes/authRoutes.js";
import logger from "./middleware/logger.js";
import notFound from "./middleware/notFound.js";
import errorHandler from "./middleware/errorHandler.js";
import { getCertificateErrorHint, initializeDatabase } from "./config/db.js";
import { query } from "./config/db.js";
import requestContext from "./middleware/requestContext.js";
import securityHeaders from "./middleware/securityHeaders.js";
import { createRateLimit } from "./middleware/rateLimit.js";
import libraryRoutes from "./routes/libraryRoutes.js";
import { isOriginAllowed } from "./utils/originPolicy.js";

dotenv.config();

const PORT = Number.parseInt(globalThis.process?.env?.PORT ?? "8000", 10);
const corsOptions = {
  origin(origin, callback) {
    if (!origin || isOriginAllowed(origin)) {
      callback(null, true);
      return;
    }

    const corsError = new Error("Not allowed by CORS");
    corsError.status = 403;
    callback(corsError);
  },
  methods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
  allowedHeaders: ["Content-Type", "Authorization", "X-Session-Mode"],
  credentials: true,
};

const authMutationRateLimit = createRateLimit({ windowMs: 15 * 60_000, max: 20, keyPrefix: "auth" });
const authSessionRateLimit = createRateLimit({ windowMs: 60_000, max: 120, keyPrefix: "auth-session" });
const authRateLimit = (req, res, next) => {
  const isSessionRead = req.method === "GET" && req.path === "/me";
  return (isSessionRead ? authSessionRateLimit : authMutationRateLimit)(req, res, next);
};

const createApp = () => {
  const app = express();

  app.set("trust proxy", 1);
  app.disable("x-powered-by");
  app.use(requestContext);
  app.use(securityHeaders);
  app.use(cors(corsOptions));
  app.use(express.json({ limit: "100kb" }));
  app.use(logger);

  app.get("/", (_req, res) => {
    res.status(200).send(`
      <!DOCTYPE html>
      <html lang="en">
        <head>
          <meta charset="UTF-8" />
          <meta name="viewport" content="width=device-width, initial-scale=1.0" />
          <title>Compare Devices Backend</title>
          <style>
            :root {
              color-scheme: light;
              --bg-start: #f8fafc;
              --bg-end: #dbeafe;
              --card: rgba(255, 255, 255, 0.92);
              --text: #0f172a;
              --muted: #475569;
              --accent: #0f766e;
              --accent-soft: #ccfbf1;
              --border: rgba(15, 23, 42, 0.08);
            }

            * {
              box-sizing: border-box;
            }

            body {
              margin: 0;
              min-height: 100vh;
              font-family: "Segoe UI", Tahoma, Geneva, Verdana, sans-serif;
              color: var(--text);
              background:
                radial-gradient(circle at top, rgba(14, 165, 233, 0.2), transparent 35%),
                linear-gradient(160deg, var(--bg-start), var(--bg-end));
              display: grid;
              place-items: center;
              padding: 24px;
            }

            .card {
              width: min(680px, 100%);
              background: var(--card);
              border: 1px solid var(--border);
              border-radius: 24px;
              padding: 32px;
              box-shadow: 0 20px 60px rgba(15, 23, 42, 0.12);
              backdrop-filter: blur(10px);
            }

            .badge {
              display: inline-flex;
              align-items: center;
              gap: 10px;
              padding: 10px 14px;
              border-radius: 999px;
              background: var(--accent-soft);
              color: var(--accent);
              font-weight: 700;
              letter-spacing: 0.02em;
            }

            .dot {
              width: 10px;
              height: 10px;
              border-radius: 50%;
              background: #10b981;
              box-shadow: 0 0 0 6px rgba(16, 185, 129, 0.16);
            }

            h1 {
              margin: 20px 0 12px;
              font-size: clamp(2rem, 4vw, 3rem);
              line-height: 1.05;
            }

            p {
              margin: 0;
              color: var(--muted);
              font-size: 1rem;
              line-height: 1.7;
            }

            .links {
              margin-top: 28px;
              display: grid;
              gap: 14px;
            }

            a {
              display: block;
              text-decoration: none;
              color: inherit;
              background: white;
              border: 1px solid rgba(15, 23, 42, 0.08);
              border-radius: 16px;
              padding: 16px 18px;
              transition: transform 160ms ease, box-shadow 160ms ease, border-color 160ms ease;
            }

            a:hover {
              transform: translateY(-2px);
              border-color: rgba(15, 118, 110, 0.25);
              box-shadow: 0 12px 30px rgba(15, 23, 42, 0.08);
            }

            strong {
              display: block;
              margin-bottom: 4px;
              font-size: 1rem;
            }

            span {
              color: var(--muted);
              font-size: 0.95rem;
            }
          </style>
        </head>
        <body>
          <main class="card">
            <div class="badge">
              <span class="dot"></span>
              Server Running
            </div>
            <h1>Everything is fine.</h1>
            <p>
              The Compare Devices backend is up, connected through Express, and ready to
              serve API requests.
            </p>
            <div class="links">
              <a href="/api/health">
                <strong>Health Check</strong>
                <span>Open <code>/api/health</code> to confirm the backend responds with status data.</span>
              </a>
              <a href="/api/devices">
                <strong>Devices API</strong>
                <span>Open <code>/api/devices</code> to view the device records coming from PostgreSQL.</span>
              </a>
            </div>
          </main>
        </body>
      </html>
    `);
  });

  app.get("/api/health", async (req, res) => {
    try {
      await query("SELECT 1");
      res.status(200).json({ status: "ok", service: "specmine-api", requestId: req.requestId, timestamp: new Date().toISOString() });
    } catch {
      res.status(503).json({ status: "degraded", service: "specmine-api", requestId: req.requestId });
    }
  });

  app.use("/api/devices", createRateLimit({ max: 120, keyPrefix: "devices" }), deviceRoutes);
  app.use("/api/auth", authRateLimit, authRoutes);
  app.use("/api/library", createRateLimit({ max: 120, keyPrefix: "library" }), libraryRoutes);

  app.use(notFound);
  app.use(errorHandler);

  return app;
};

const app = createApp();
let databaseInitializationPromise;

const initializeApp = async () => {
  if (!databaseInitializationPromise) {
    databaseInitializationPromise = initializeDatabase();
  }

  await databaseInitializationPromise;
  return app;
};

const isDirectRun =
  process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;

if (isDirectRun) {
  try {
    await initializeApp();
    app.listen(PORT, () => console.log(`Server started on port ${PORT}`));
  } catch (error) {
    console.error("Failed to start server:", error);
    const hint = getCertificateErrorHint(error);
    if (hint) console.error(hint);
    process.exit(1);
  }
}

export { app, createApp, initializeApp };
