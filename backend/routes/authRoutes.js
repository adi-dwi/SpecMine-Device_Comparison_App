import express from "express";
import {
  changePassword,
  endOtherSessions,
  getCurrentUser,
  getSessions,
  loginUser,
  logoutUser,
  registerUser,
  updateProfile,
} from "../controllers/authController.js";
import { confirmCode, requestVerification, resendCode } from "../controllers/verificationController.js";
import protect from "../middleware/authMiddleware.js";

const router = express.Router();

// Register and login answers can carry a session token, so none of these may be cached.
router.use((_req, res, next) => {
  res.setHeader("Cache-Control", "no-store");
  next();
});

router.post("/register", registerUser);
router.post("/login", loginUser);
router.post("/verification", protect, requestVerification);
router.post("/verification/confirm", confirmCode);
router.post("/verification/resend", resendCode);
router.get("/me", protect, getCurrentUser);
router.post("/logout", protect, logoutUser);
router.put("/profile", protect, updateProfile);
router.put("/password", protect, changePassword);
router.get("/sessions", protect, getSessions);
router.delete("/sessions/others", protect, endOtherSessions);

export default router;
