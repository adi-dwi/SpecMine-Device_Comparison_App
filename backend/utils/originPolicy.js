const defaultAllowedOrigins = [
  "http://localhost:5173",
  "https://specmine.vercel.app",
];

const getAllowedOriginPatterns = () => (process.env.CORS_ORIGIN
  ? process.env.CORS_ORIGIN.split(",")
  : defaultAllowedOrigins
)
  .map((origin) => origin.trim())
  .filter(Boolean);

const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const isOriginAllowed = (origin) => getAllowedOriginPatterns().some((pattern) => {
  if (!pattern.includes("*")) return pattern === origin;
  const wildcardRegex = new RegExp(`^${pattern.split("*").map(escapeRegex).join(".*")}$`);
  return wildcardRegex.test(origin);
});

export { getAllowedOriginPatterns, isOriginAllowed };
