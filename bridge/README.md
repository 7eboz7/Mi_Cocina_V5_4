# Mi Cocina ↔ ChatGPT private bridge

This is a private, additive inbox. It does not replace localStorage, import a backup, or delete/overwrite PWA records.

## Deploy (one-time account setup)
1. Create a Cloudflare D1 database named `mi-cocina-bridge`.
2. Put its database ID in `wrangler.toml`.
3. Run `npx wrangler d1 execute mi-cocina-bridge --remote --file=schema.sql`.
4. Deploy with `npx wrangler deploy`.
5. Set a long random secret: `npx wrangler secret put API_TOKEN`.
6. Copy the Worker URL and bearer token into Mi Cocina's bridge settings. Keep the token private.
7. Import `openapi.yaml` as an authenticated custom GPT Action / connector, set the Worker URL and the same bearer token. Do not publish the action publicly.

Cloudflare account provisioning, D1 creation, secret entry and connector authorization are account-owner steps; they cannot be performed by repository code. The PWA remains fully usable without the bridge.

## Flow
ChatGPT action → authenticated Worker → D1 pending inbox → Mi Cocina pulls package → existing transfer.js validates and previews → user confirms → local snapshot → additive write to `miCocinaV5` → idempotent receipt → remote acknowledgement.

The Worker stores only transfer packages waiting for pickup. The local app keeps its existing confirmation and validation screen. A failed import is not acknowledged, so it remains available for retry.

## Security
- HTTPS, bearer authentication, strict record limits, idempotent batch IDs.
- Do not send full backups or sensitive medical/identity data.
- Rotate the API token if it is exposed.
- D1 is private to the Worker; do not enable public database access.
