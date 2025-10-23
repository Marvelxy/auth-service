import express from "express";
import passport from "passport";
import { profile } from "../controllers/UserController.js";
import {
  register,
  login,
  refreshToken,
  logout,
  logoutAll,
  issueTokensForUser,
  authenticateMiddleware
} from "../controllers/AuthController.js";

const router = express.Router();

router.post("/register", register);
router.post("/login", login);
router.post("/refresh", refreshToken);
router.post("/logout", logout);
router.post("/logoutAll", logoutAll);
router.get("/profile", authenticateMiddleware, profile);


router.get("/oauth/:provider", (req, res, next) => {
  const provider = req.params.provider;
  const options = { scope: ["email", "profile"], state: "state" };

  if (provider === "google") {
    return passport.authenticate("google", options)(req, res, next);
  }

  return res.status(404).json({ error: "unknown provider" });
});

router.get("/oauth/:provider/callback", (req, res, next) => {
  const provider = req.params.provider;
  passport.authenticate(provider, { session: false }, (err, user) => {
    if (err) return res.status(500).json({ error: "auth failed" });
    if (!user) return res.status(401).json({ error: "no user" });

    const tokens = issueTokensForUser(user);
    return res.json(tokens);
  })(req, res, next);
});

export default router;
