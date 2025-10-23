import request from "supertest";
import { expect } from "chai";
import app from "../src/server.js";

import { sequelize } from "../src/config/db/db.js";

before(async () => {
  await sequelize.sync({ force: true });
});

describe("Auth Service Integration", () => {
  let accessToken, refreshToken;

  it("should register a new user", async () => {
    const res = await request(app).post("/api/auth/register").send({
      name: "Test User",
      email: "test@example.com",
      password: "password123",
    });

    expect(res.status).to.equal(201);
    accessToken = res.body.accessToken;
    refreshToken = res.body.refreshToken;
  });

  it("should log in the existing user", async () => {
    const res = await request(app).post("/api/auth/login").send({
      email: "test@example.com",
      password: "password123",
    });

    expect(res.status).to.equal(200);
    accessToken = res.body.accessToken;
    refreshToken = res.body.refreshToken;
  });

  it("should access the profile with a valid token", async () => {
    const res = await request(app)
      .get("/api/profile")
      .set("Authorization", `Bearer ${accessToken}`);

    expect(res.status).to.equal(200);
  });

  it("should refresh the access token with a valid refresh token", async () => {
    const res = await request(app)
      .post("/api/auth/refresh")
      .send({ token: refreshToken });

    expect(res.status).to.equal(200);
    accessToken = res.body.accessToken;
  });

  it("should log out the user", async () => {
    const res = await request(app)
      .post("/api/auth/logout")
      .set("Authorization", `Bearer ${accessToken}`);

    expect(res.status).to.equal(200);
  });

  it("should reject access to profile after logout", async () => {
    const res = await request(app)
      .get("/api/profile")
      .set("Authorization", `Bearer ${accessToken}`);

    expect(res.status).to.equal(401);
  });
});
