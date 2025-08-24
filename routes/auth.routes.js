// Load .env variables first
import dotenv from "dotenv";
dotenv.config();

import express from "express";
import passport from "passport";
import jwt from "jsonwebtoken";
import User from "../models/user.model.js";
import { Strategy as GoogleStrategy } from "passport-google-oauth20";

const router = express.Router();

// Configure Google OAuth strategy
passport.use(
  new GoogleStrategy(
    {
      clientID: process.env.GOOGLE_CLIENT_ID,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET,
      callbackURL: "/auth/google/callback",
    },
    async (_accessToken, _refreshToken, profile, done) => {
      try {
        const email = profile.emails?.[0]?.value?.toLowerCase() || null;
        const googleId = profile.id;
        const name = profile.displayName || "";
        const avatar = profile.photos?.[0]?.value || "";

        // Check if user exists
        let user = await User.findOne({ googleId });
        if (!user && email) {
          // Try to link by email
          user = await User.findOneAndUpdate(
            { email },
            { googleId, name, avatar },
            { new: true }
          );
        }

        // If still no user, create new
        if (!user) {
          user = await User.create({ googleId, email, name, avatar });
        }

        return done(null, user);
      } catch (e) {
        return done(e);
      }
    }
  )
);

// Route: start Google login
router.get(
  "/google",
  passport.authenticate("google", { scope: ["profile", "email"] })
);

// Route: Google callback
router.get(
  "/google/callback",
  passport.authenticate("google", {
    session: false,
    failureRedirect: "/auth/fail",
  }),
  (req, res) => {
    // Generate JWT after successful login
    const user = req.user;
    const token = jwt.sign(
      {
        id: user._id.toString(),
        email: user.email,
        name: user.name,
        avatar: user.avatar,
      },
      process.env.JWT_SECRET,
      { expiresIn: "7d" }
    );

    // For frontend SPA flow: redirect to /dashboard?token=...
    const target = `${process.env.CLIENT_ORIGIN}/dashboard?token=${token}`;
    return res.redirect(target);
  }
);

// Route: login failure
router.get("/fail", (_req, res) =>
  res.status(401).json({ error: "Google auth failed" })
);

// Route: /auth/success (Postman-friendly)
// Generates JWT directly for testing without frontend
router.get("/success", async (req, res) => {
  try {
    // For testing purposes, find any user (you can customize)
    const user = await User.findOne(); // just grabs one user
    if (!user) return res.status(404).json({ error: "No user found" });

    // Generate token
    const token = jwt.sign(
      { id: user._id.toString(), email: user.email, name: user.name },
      process.env.JWT_SECRET,
      { expiresIn: "7d" }
    );

    res.json({
      message: "Login success (Postman test)",
      token,
      user: { id: user._id, email: user.email, name: user.name },
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Export router as default
export default router;
