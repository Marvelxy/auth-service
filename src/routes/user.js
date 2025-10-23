import express from "express";
import { profile } from "../controllers/UserController.js";
import { authenticateMiddleware } from "../controllers/AuthController.js";

const router = express.Router();

router.get("/profile", authenticateMiddleware, profile);

export default router;
