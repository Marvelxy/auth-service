import { sequelize } from "./db.js";

export async function initDb(retries = 10, delay = 3000) {
  while (retries > 0) {
    try {
      await sequelize.authenticate();
      // ensure models are loaded before sync (importing above registers them)
      await sequelize.sync({ alter: true });
      console.log("✅ MySQL database connected and synced.");
      return;
    } catch (err) {
      retries -= 1;
      console.error(`❌ DB connection failed. Retries left: ${retries}`, err.message);
      if (retries === 0) {
        console.error("Database initialization failed after several attempts.");
        throw err;
      }
      await new Promise((r) => setTimeout(r, delay));
    }
  }
}
