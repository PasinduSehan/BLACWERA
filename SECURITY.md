# Security Policy

## Reporting a Vulnerability
If you discover a security vulnerability within BLACWERA ERP, please contact the repository maintainer directly rather than opening a public issue.

## Security Rules for Developers
- **NEVER** commit .env files, API keys, JWT secrets, or database passwords to the repository.
- Always validate and sanitize user inputs on the backend.
- Follow Role-Based Access Control (RBAC) rules for all protected API routes.
