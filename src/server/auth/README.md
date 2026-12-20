# Auth (`src/server/auth`)

Auth.js v5 (Credentials provider, JWT session cookie) + our own flows for
registration, e-mail verification and password reset.

## The rule: authorize on the server, every time

| Where | Call |
| --- | --- |
| Admin page / layout (Server Component) | `await requireAdmin()` (or `requireAdmin({ role: "OWNER" })`) |
| Admin server action | `await requireAdmin()` as the **first line**, before parsing input |
| Admin route handler | `const user = await getCurrentUser()`; return 401/403 unless `hasAdminAccess(user.role)` |
| Customer page / action | `await requireUser({ returnTo: "/moj-nalog" })`; load data **by `user.id`**, never by an id from the client |

`src/proxy.ts` (cookie check for `/admin/*`) and `src/app/admin/(panel)/layout.tsx`
are only a first line: layouts are not re-rendered on every navigation and
server actions can be called directly, so **every admin page, action and
route handler must call `requireAdmin()` itself.** Hiding a button is not
authorization.

New admin pages go under `src/app/admin/(panel)/` (guarded layout);
`/admin/prijava` lives outside the group.

## Modules

- `guards.ts` — `getCurrentUser()` (re-validates the user against the DB on each request: blocked, unverified, or `sessionVersion` changed ⇒ no session), `requireUser()`, `requireAdmin()`.
- `config.ts` — Auth.js setup (`auth`, `signIn`, `signOut`). No `/api/auth` route is mounted.
- `actions.ts` — thin server actions for the forms.
- `service.ts` — flows: `authenticate`, `registerUser`, `verifyEmail` (token + password), `resendVerification`, `requestPasswordReset`, `resetPassword`.
- `policy.ts` — pure role/session rules; `redirect.ts` — open-redirect sanitizer; `tokens.ts` — token generation/hashing; `password.ts` — argon2id.
- `rate-limits.ts` — all auth limits in one place.

## Guarantees

- Generic answers: login always says "Pogrešan e-mail ili lozinka."; register,
  forgot-password and resend always give the same message (and do the same
  password-hash work; e-mails are sent after the response via `after()`).
- Tokens: 32 random bytes, only the SHA-256 hash is stored, single-use (row
  deleted inside the same transaction as the protected change), 24 h
  (verification) / 1 h (reset).
- **Account pre-hijacking.** Threat: an attacker registers the victim's
  address with the attacker's password; the victim clicks the verification
  link and hands over a verified account with their guest orders (name,
  address, phone) linked. Mitigation: verifying requires the password chosen
  at registration (`verifyEmail(token, password)`); a wrong password consumes
  nothing and links nothing (5 attempts / 15 min per link + IP). Re-registering
  an unverified address never changes its password or name, it only re-sends
  the link. The real owner uses "Zaboravljena lozinka": the reset link proves
  ownership, replaces the password, verifies the address, links the orders
  and bumps `sessionVersion`, which ends the attacker's sessions.
- Password reset bumps `User.sessionVersion` ⇒ all sessions end.
- Sign-out clears this browser's cookie. JWT sessions are stateless: a copied
  cookie stays valid until it expires (30 days) unless the password is reset
  or the user is blocked.
- Admin accounts: `npm run admin:create` (interactive, hidden password).
