# Security Specification — Persian Portfolio CMS

## 1. Data Invariants
1. Public portfolio content (`profile/main`, `projects`, `skills`, `experiences`, `education`, `stats/public`) is readable by anyone; mutations are strictly restricted to the verified admin (`hrn.master21@gmail.com` with `email_verified == true` or doc in `/admins/{uid}`).
2. Contact messages (`/messages/{messageId}`) isolate PII: anyone may `create` a strictly validated message with `status == 'unread'` and `createdAt == request.time`, while `get`, `list`, `update`, and `delete` are strictly admin-only.
3. Public counters (`/stats/public`) may only increment `totalVisits`, `profileLikes`, or `resumeDownloads` by exact `+1` per write with `updatedAt == request.time`; arbitrary decrements or jumps are blocked.
4. All string inputs enforce strict `.size()` bounds; all arrays enforce `.size() <= MAX` and first-element type checks; all document IDs match `^[a-zA-Z0-9_\-]+$` (<= 128 chars).
5. Express API routes sanitize inputs via Zod, apply `helmet` headers and rate limiting, enforce SSRF allowlisting on GitHub proxy (`api.github.com` only), and escape HTML in generated printable resumes.

## 2. Adversarial Payloads ("Dirty Dozen")
1. Non-admin writes to `/profile/main` → PERMISSION_DENIED
2. Unverified admin email spoof writes to `/projects/p1` → PERMISSION_DENIED
3. Public user calls `list` or `get` on `/messages` → PERMISSION_DENIED
4. Contact message created with `status: "read"` → PERMISSION_DENIED
5. Contact message created with shadow field `isAdmin: true` → PERMISSION_DENIED
6. Contact message created with spoofed past `createdAt` → PERMISSION_DENIED
7. Contact message created with > 3000 char `body` → PERMISSION_DENIED
8. Public counter `/stats/public` updated with `totalVisits += 1000` → PERMISSION_DENIED
9. Public counter `/stats/public` updated with negative increment → PERMISSION_DENIED
10. Project created with 200-char poisoned ID → PERMISSION_DENIED
11. Project created with 25-item `techStack` array → PERMISSION_DENIED
12. Unknown collection `/secret_notes/1` read or write → PERMISSION_DENIED
