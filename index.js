import express from "express";
import mongoose from "mongoose";
import dotenv from "dotenv";
import path from "path";
import passport from "passport";

import notesRouter from "./routes/notes.routes.js";
import authRouter from "./routes/auth.routes.js";

dotenv.config();
const app = express();
app.use(express.json());
app.use(passport.initialize());

// Serve static frontend

// Serve static frontend
app.use(express.static(path.join(path.resolve(), "public")));

// SPA fallback: serve index.html for all non-API, non-auth routes
app.get(/^\/(?!api|auth|static).*/, (req, res) => {
  res.sendFile(path.join(path.resolve(), "public", "index.html"));
});

// Routes
app.use("/auth", authRouter);
app.use("/api/notes", notesRouter);

const PORT = process.env.PORT || 4000;

mongoose
  .connect(process.env.MONGO_URI)
  .then(() => console.log("Mongo connected"))
  .catch((err) => console.error("Mongo connection error:", err));

app.listen(PORT, () =>
  console.log(`Server running on http://localhost:${PORT}`)
);
