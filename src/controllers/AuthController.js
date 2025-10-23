const revokedTokens = new Set();

import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import { User } from "../models/User.js";
import { UserSession } from "../models/UserSession.js";
import dotenv from "dotenv";

dotenv.config();

const ACCESS_TOKEN_SECRET = process.env.JWT_ACCESS_SECRET;
const REFRESH_TOKEN_SECRET = process.env.JWT_REFRESH_SECRET;
const ACCESS_TOKEN_TTL = process.env.ACCESS_TOKEN_TTL || "900s";
const REFRESH_TOKEN_TTL = process.env.REFRESH_TOKEN_TTL || "7d";

/**
 * Helper: issue tokens (access + refresh). 
 * NOTE: refresh token will be persisted per session by caller.
 */
const createTokens = (payload) => {
  const accessToken = jwt.sign(payload, ACCESS_TOKEN_SECRET, { expiresIn: ACCESS_TOKEN_TTL });
  const refreshToken = jwt.sign(payload, REFRESH_TOKEN_SECRET, { expiresIn: REFRESH_TOKEN_TTL });
  return { accessToken, refreshToken };
};

export const register = async (req, res) => {
  try {
    const { email, password, name } = req.body;
    if (!email || !password || !name) {
      return res.status(400).json({ message: "Missing fields" });
    }

    const existing = await User.findOne({ where: { email } });
    if (existing) {
      return res.status(409).json({ message: "Email already registered" });
    }

    const hashed = await bcrypt.hash(password, 10);

    // create user with refreshToken stored as session below (atomic create + session)
    const user = await User.create({ email, passwordHash: hashed, name });

    // generate tokens
    const tokens = createTokens({ id: user.id, email: user.email });

    // persist refreshToken as a session
    const deviceInfo = req.headers["user-agent"] || null;
    const ip = req.ip || req.headers["x-forwarded-for"] || null;
    await UserSession.create({
      userId: user.id,
      refreshToken: tokens.refreshToken,
      deviceInfo,
      ip,
      // optional: set expiresAt based on REFRESH_TOKEN_TTL (parse TTL if you want)
    });

    return res.status(201).json({
      user: { id: user.id, name: user.name, email: user.email },
      accessToken: tokens.accessToken,
      refreshToken: tokens.refreshToken,
    });
  } catch (err) {
    console.error("Registration error:", err);
    res.status(500).json({ message: "Registration failed" });
  }
};

export const login = async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) return res.status(400).json({ message: "Missing fields" });

    const user = await User.findOne({ where: { email } });
    if (!user) return res.status(401).json({ message: "Invalid credentials" });

    const valid = await bcrypt.compare(password, user.passwordHash);
    if (!valid) return res.status(401).json({ message: "Invalid credentials" });

    const tokens = createTokens({ id: user.id, email: user.email });

    // create a session entry (one per device/login)
    const deviceInfo = req.headers["user-agent"] || null;
    const ip = req.ip || req.headers["x-forwarded-for"] || null;
    await UserSession.create({
      userId: user.id,
      refreshToken: tokens.refreshToken,
      deviceInfo,
      ip,
    });

    res.json({
      user: { id: user.id, name: user.name, email: user.email },
      accessToken: tokens.accessToken,
      refreshToken: tokens.refreshToken,
    });
  } catch (err) {
    console.error("Login error:", err);
    res.status(500).json({ message: "Login failed" });
  }
};

/**
 * Refresh flow:
 * - Client sends { token: <refreshToken> }
 * - Verify token signature
 * - Look up a UserSession record with that refresh token and not revoked
 * - If found, optionally rotate refresh token: issue new refresh token, update session.refreshToken
 * - Return new access token (and rotated refresh token if rotating)
 */
export const refreshToken = async (req, res) => {
  try {
    const { token } = req.body;
    if (!token) return res.status(401).json({ message: "Missing refresh token" });

    let decoded;
    try {
      decoded = jwt.verify(token, REFRESH_TOKEN_SECRET);
    } catch (err) {
      return res.status(403).json({ message: "Invalid or expired refresh token" });
    }

    // find session by token
    const session = await UserSession.findOne({ where: { refreshToken: token, revoked: false } });
    if (!session) return res.status(403).json({ message: "Refresh token revoked or not found" });

    // optionally ensure session.expiresAt > now

    // issue new access token, optionally rotate refresh token
    const accessToken = jwt.sign({ id: decoded.id, email: decoded.email }, ACCESS_TOKEN_SECRET, {
      expiresIn: ACCESS_TOKEN_TTL,
    });

    // Rotate refresh token (recommended). Replace session.refreshToken atomically.
    const newRefreshToken = jwt.sign({ id: decoded.id, email: decoded.email }, REFRESH_TOKEN_SECRET, {
      expiresIn: REFRESH_TOKEN_TTL,
    });

    session.refreshToken = newRefreshToken;
    await session.save();

    return res.json({ accessToken, refreshToken: newRefreshToken });
  } catch (err) {
    console.error("Refresh error:", err);
    res.status(403).json({ message: "Invalid or expired token" });
  }
};

/**
 * Logout (single session): client must send Authorization: Bearer <accessToken>
 * and also send body { refreshToken } or we can remove session by accessToken -> user id and refresh token lookup.
 * We'll prefer to revoke by refresh token if provided, otherwise by user+ip+device heuristics.
 */
export const logout = async (req, res) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader) {
      return res.status(401).json({ message: "No token provided" });
    }

    const token = authHeader.split(" ")[1];
    const decoded = jwt.verify(token, ACCESS_TOKEN_SECRET);

    const user = await User.findByPk(decoded.id);
    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }

    // Revoke all user sessions (logout from all devices)
    await UserSession.update({ revoked: true }, { where: { userId: user.id } });

    // Add current access token to in-memory blacklist for instant invalidation
    revokedTokens.add(token);

    if (user.provider && user.providerAccessToken) {
      try {
        switch (user.provider) {
          case "google":
            await fetch(`https://accounts.google.com/o/oauth2/revoke?token=${user.providerAccessToken}`);
            break;
          default:
            console.log(`No logout endpoint configured for provider: ${user.provider}`);
        }
      } catch (providerError) {
        console.error(`Error logging out from ${user.provider}:`, providerError);
      }
    }

    return res.status(200).json({
      message: "Logged out successfully from all sessions and connected providers",
    });
  } catch (err) {
    console.error("Logout error:", err);
    return res.status(500).json({ message: "Logout failed" });
  }
};

export const logoutAll = async (req, res) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader) return res.status(401).json({ message: "No token provided" });
    const token = authHeader.split(" ")[1];
    const decoded = jwt.verify(token, ACCESS_TOKEN_SECRET);
    await UserSession.update({ revoked: true }, { where: { userId: decoded.id } });
    res.json({ message: "All sessions revoked" });
  } catch (err) {
    console.error("LogoutAll error:", err);
    res.status(500).json({ message: "LogoutAll failed" });
  }
};

export const issueTokensForUser = (user) => {
  const accessToken = jwt.sign(
    { id: user.id, email: user.email },
    ACCESS_TOKEN_SECRET,
    { expiresIn: ACCESS_TOKEN_TTL }
  );
  const refreshToken = jwt.sign(
    { id: user.id, email: user.email },
    REFRESH_TOKEN_SECRET,
    { expiresIn: REFRESH_TOKEN_TTL }
  );
  return { accessToken, refreshToken };
};

// Helper for OAuth login/register
export const findOrCreateSocialUser = async (provider, profile) => {
  try {
    const email =
      profile.emails?.[0]?.value || `${profile.id}@${provider}.oauth`;

    let user = await User.findOne({
      where: { provider, providerId: profile.id },
    });

    if (!user) {
      // Try matching by email if providerId not found
      user = await User.findOne({ where: { email } });

      if (user) {
        // Link existing user to provider
        user.provider = provider;
        user.providerId = profile.id;
        await user.save();
      } else {
        // Create a new user
        user = await User.create({
          email,
          name: profile.displayName || "No Name",
          provider,
          providerId: profile.id,
          avatar: profile.photos?.[0]?.value || null,
        });
      }
    }

    return user;
  } catch (err) {
    console.error("OAuth user creation failed:", err);
    throw err;
  }
};

export const authenticateMiddleware = (req, res, next) => {
  const authHeader = req.headers.authorization;
  if (!authHeader) {
    return res.status(401).json({ message: "No token provided" });
  }

  const token = authHeader.split(" ")[1];

  if (revokedTokens.has(token)) {
    return res.status(401).json({ message: "Token has been revoked" });
  }

  jwt.verify(token, ACCESS_TOKEN_SECRET, (err, decoded) => {
    if (err)
      return res.status(401).json({ message: "Invalid or expired token" });
    req.user = decoded;
    next();
  });
};
