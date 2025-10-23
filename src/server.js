import 'dotenv/config';
import express from "express";
import bodyParser from "body-parser";
import helmet from "helmet";
import cors from "cors";
import passport from "passport";
import session from "express-session";
import authRoutes from "./routes/auth.js";
import userRoutes from "./routes/user.js";
import { initDb } from "./config/db/init-db.js";
import "./config/passport.js";

const app = express();
const PORT = process.env.PORT || 4000;

app.use(helmet());
app.use(cors());
app.use(bodyParser.json());
app.use(bodyParser.urlencoded({ extended: true }));

// Minimal session for OAuth callback flows (state validation is used)
app.use(
  session(
    {
      secret: process.env.SESSION_SECRET || 'secret',
      resave: false, saveUninitialized: true
    }
  )
);

app.use(passport.initialize());
app.use(passport.session());

app.get('/', (req, res) => res.send({ status: 'ok' }));

app.use('/api/auth', authRoutes);
app.use('/api/', userRoutes);

const startServer = async () => {
  try {
    await initDb();
    app.listen(PORT, () => console.log(`✅ Auth service running on ${PORT}`));
  } catch (err) {
    console.error("Failed to start app:", err);
  }
};

if (process.env.NODE_ENV !== "test") {
  startServer();
}

export default app;
