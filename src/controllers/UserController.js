import { User } from "../models/User.js";
import { UserSession } from "../models/UserSession.js";

export const profile = async (req, res) => {
  try {
    const user = await User.findByPk(req.user.id, {
      attributes: ["id", "name", "email"],
    });

    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }

    const sessions = await UserSession.findAll({
      where: { userId: user.id, revoked: false },
      attributes: ["id", "deviceInfo", "ip", "expiresAt", "createdAt"],
    });
    res.json({ user, sessions });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Failed to fetch profile" });
  }
};
