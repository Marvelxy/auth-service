# Sales Platform - Auth Service

This project implements an authentication service using Node.js, Express, MySQL (Sequelize), Passport (social login with Google), JWTs, and includes Docker with integration tests. It supports email/password registration, token-based authentication, refresh tokens, logout (including SSO), and OAuth social logins (Google, etc.).

⸻

## Features

Email/password registration and login

- JWT access and refresh token management
- Token rotation and session management per device
- Logout from single device or all devices (SSO logout)
- OAuth 2.0 social login (Google, etc.)
- Integration tests for core auth flows
- Dockerized development and testing environments

## Quick Start (Docker)

### Check system dependencies:

```bash
$ make check-deps
```

### Bring up the service and MySQL container:

```bash
$ make docker-up
```

```
Auth service: http://localhost:4000
MySQL: port 3306
Tester service runs in a separate container and does not start when running the app.
```

Run tests in a test-only profile:

```bash
$ make test
```

The test database is isolated and reset every time the test container starts.

### Endpoints

```
Method  Route                               Description
------  ------                              -----------
POST    /api/auth/register                  Register with email + password
POST    /api/auth/login                     Login with email + password (returns access + refresh tokens)
POST    /api/auth/refresh                   Use refresh token to get new access token
POST    /api/auth/logout                    Revoke refresh token (single session / SSO logout)
POST    /api/auth/logoutAll                 Revoke all refresh tokens (logout from all devices)
GET     /api/auth/profile                   Get current user’s profile (requires Authorization: Bearer <access_token>)
GET     /api/auth/oauth/:provider           OAuth redirect (Passport strategies)
GET     /api/auth/oauth/:provider/callback  OAuth callback
```

## Security Notes

- Tokens are rotated on refresh to prevent replay attacks.
- SSO logout clears sessions and revokes refresh tokens.
- OAuth uses secure OAuth 2.0 flows; CSRF and XSS mitigations should be considered in production.
- Sessions are tracked per device using UserSession.

## Environment Variables

Required for local and Docker development:

## JWT secrets

The project includes a _**.env.example**_ file. Make sure to copy it into a _**.env**_ file

# Testing

- Tests run against an isolated test database (test_db).
- Test container uses profiles: ["test"] in Docker Compose to avoid starting app/db unnecessarily.
- Reset database automatically on container start.

### Run tests:

```bash
make test
```

### Notes

- This is a demo-level implementation. For production: review design.md for security hardening, secrets management, and scaling strategies.

- Video demo: [Watch here](https://drive.google.com/file/d/1Y1qDz2KK3WPW0Uo5hAp17v3E9pScOmys/view?usp=sharing)
