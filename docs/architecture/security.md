# Public synthetic demo security contract

This is a Phase 00 design. Implement and test the following controls before exposing session-backed data.

## Session and database boundaries

- Generate a random 32-byte opaque token using Node's platform RNG. Persist only its SHA-256 digest beside a separate internal UUID. Hash is for lookup, not caller access. Reuse a valid cookie on session bootstrap, atomically seed before releasing it, and expire the session after 24 hours. Expired cookies receive a fresh scoped session on bootstrap. Do not place tokens or database secrets in logs, cursors, HTML, query strings or JSON.
- Production cookie: `__Host-swiftship_demo`, HttpOnly, Secure, SameSite=Lax, Path=/, no Domain. Local HTTP loopback uses a distinct non-prefixed name and omits Secure. Reject cookie formats that do not match the configured token length/encoding. For scoped reads, look up token digest and expiry server-side and derive the UUID. Apply scope to every statement, join and mutation, including ID-based access and foreign keys.
- Split runtime and migration database users. Runtime cannot manage schema or use Supabase service-role. Enforce row policies on mutable session tables using transaction-local session context set only by trusted server code after lookup. Bootstrap/token lookup requires narrow reviewed entry points with fixed search path and explicitly revoked public execution. Bind scope and execute within one checked-out transaction to avoid pool context bleed. Validate PostgreSQL grants, pool mode and reset behavior in Phase 01.
- Enforce same origin on browser mutations against configured scheme/host/port, require expected media type, size limits, Zod inputs and operation allowlists. Use parameterized SQL and static sort/filter mappings. Escape raw source text with normal React text rendering. Neither user input nor simulator fetches remote content or executes SQL, sends real mail, or reaches credentials.
- Before bootstrap, atomically limit session allocation per trusted platform client identity and globally. Proposed launch defaults are 6 new sessions per trusted identity per hour, 500 active globally, 12 data mutations per session per minute and 100 per lifetime; bound session storage to 20,000 raw occurrences. Use explicit server DB accounting and prune expired scopes in bounded batches. Verify platform forwarded identity, reject untrusted fallbacks in production, record applied provider/account quotas and adjust release defaults against measured capacity. No account or login required for an evaluator.
- Validate server environment lazily at runtime. Separate application, migration and integration-test variables. Enforce canonical origin and TLS in hosted driver config. Return safe error envelope, a scoped 404, and structured server diagnostics with correlation ID and operation only. Database credentials stay on the server.

## Gates

P01 verifies scoped DB constraints and least privilege. P02 exercises independent cookie jars, expiry, rate accounting, and access-denial expectations with synthetic fixtures. P06 verifies public incognito entry and no credential or source payload leakage in artifacts. P07 repeats scope, idempotency and atomicity checks for stretch mutations. P08 reviews source and deployment configuration defensively. No authorization behavior is claimed from the foundation shell.

## Phase 02 local implementation

The runtime rejects privileged login flags or schema ownership, uses SET LOCAL ROLE swiftship_runtime and resolves hashed opaque tokens through two fixed-search-path functions. Cookie sessions expire after 24 hours. Session creation has per-client and global bounds; mutations and raw storage have scoped quotas. Production requires verified TLS and authenticated deployment identity metadata. Local HTTP uses the distinct loopback cookie. The hosted Vercel and Supabase role/pooler configuration and expired-session cleanup procedure remain deployment gates.
