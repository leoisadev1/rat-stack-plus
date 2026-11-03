---
"create-rat-stack-plus": patch
---

Pin Better Auth to 1.7.16 in generated apps. Better-T-Stack 3.44.1 still emits 1.7.5, which the Better Auth security release of 2026-11-03 fixes, so every `better-auth` and `@better-auth/*` entry is rewritten before install.
