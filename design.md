# Design Document — Authentication Service (MySQL)

## Overall Approach & Key Design Decisions

- **Modular and Scalable**: Authentication, session, and profile logic separated into controllers; social login via Passport strategies.
- **Token-Based Auth**: Short-lived access tokens + long-lived refresh tokens with rotation and revocation per session.
- **SSO and Session Management**: Device/IP-specific sessions tracked in UserSession; logout revokes all refresh tokens.
- **Social Authentication**: OAuth support for Google with automatic account linking and provider logout.
- **Security**: JWT secrets in env vars, token rotation, revoked token handling, and prepared for CSRF/XSS prevention.
- **Docker & Testing**: Separate test profile with ephemeral test DB; integration tests for registration, login, token refresh, logout, and profile.
- **Env Management**: dotenv ensures secure injection of environment variables.

## Security / Compliance

- HTTPS required in production.
- OAuth flows use `state` to mitigate CSRF during redirects.
- Access tokens are short-lived; refresh tokens stored and rotated.
- Use Helmet middleware to set secure headers. Input validation and output encoding recommended for any UI.

## Observability

- Add structured logging and correlation IDs.
- Expose metrics endpoint for Prometheus.
- Instrument with OpenTelemetry for distributed tracing.

## Assumptions

- Provider credentials are stored in env vars.
- DB credentials in `.env` are used for local Docker development.
