# Deferred Work

- source_spec: `_bmad-output/implementation-artifacts/spec-gh-6-replace-postgresql-with-sql-server.md`
  summary: Add Infrastructure tests for the EF Core setup (AddInfrastructure registers the SQL Server provider and reads the connection string lazily; AppDbContextFactory has exactly the expected migrations and HasPendingModelChanges() is false).
  evidence: Every project under src/server/tests has no .cs files, so a provider regression or migration/snapshot drift passes `dotnet test`; `has-pending-model-changes` is a manual command only. The gap dates back to 1.1-T2 and wasn't caused by the provider swap.
- source_spec: `_bmad-output/implementation-artifacts/spec-gh-6-replace-postgresql-with-sql-server.md`
  summary: Automate a Docker Compose smoke run in CI (sqlserver healthy, migrator exits 0 and records InitialCreate, second migrator run is a no-op).
  evidence: `docker compose config -q` only checks syntax; a wrong healthcheck path or connection-string typo is found only when someone runs the stack. Belongs with migrations in CI (1.1-T8).
- source_spec: `_bmad-output/implementation-artifacts/spec-1-2-t4-banner-component.md`
  summary: Keep keyboard focus on working buttons (banner action, sign-up submit) instead of disabling them, e.g. `aria-disabled` plus a click guard, and decide it once for the whole client.
  evidence: Setting `disabled` on the focused button triggers the focus fixup rule and moves focus to `body`, so keyboard and screen-reader users lose their place after "Resend confirmation" or "Create account". The banner follows the existing pattern and the UX rule "working buttons stay disabled", so changing it is a project-wide decision, not a banner fix.
- source_spec: `_bmad-output/implementation-artifacts/spec-1-3-t3-sign-in-screen.md`
  summary: Add an app-wide request timeout (e.g. an interceptor or a shared `timeout` on API calls) so a hung sign-in, sign-up or any other request ends in the network/fallback form message instead of a busy button until reload.
  evidence: `SignInService` and `SignUpService` await `firstValueFrom(authClient.…)` with no timeout; only `AuthService.signOut` uses `timeout(SIGN_OUT_TIMEOUT_MS)`. Found by the 1.3-T3 review (both hunters); medium, because the user can still reload.
- source_spec: `_bmad-output/implementation-artifacts/spec-1-3-t3-sign-in-screen.md`
  summary: Move the shared signed-out page layout (`styles/_auth-page.scss`, copied into each page's component styles) into global styles, or set a deliberate component style budget, before reset password (1.4) adds the third copy; then restore `margin-inline-start` in `sign-in-page.scss`.
  evidence: The `auth-page` mixin takes about 3.95 kB of the 4 kB `anyComponentStyle` warning budget per page; sign-in fits only by using `margin-left` (about 50 bytes of headroom). Design note 1.3-T3, risk 8.
