# Mi Cocina ↔ ChatGPT private bridge

Private, additive inbox for Mi Cocina. The bridge never replaces localStorage, imports a full backup, or deletes/overwrites PWA records.

## Current integration modes

- **MCP Streamable HTTP:** configure ChatGPT with the Worker URL ending in `/mcp` and bearer-token authentication. The MCP endpoint implements JSON-RPC `initialize`, `notifications/initialized`, `ping`, `tools/list` and `tools/call`.
- **REST compatibility:** the existing `/v1/health`, `/v1/transfers` and `/v1/ack` endpoints remain available for the PWA and existing clients.

### MCP tools

1. `mi_cocina_registrar_paquete` — validates and stores a package in D1's pending inbox. Accepts only the existing transfer format (`mi-cocina-transfer`, version 1, schema 4). Repeated identical batch IDs are idempotent; a reused ID with different content is rejected.
2. `mi_cocina_estado_puente` — reports bridge availability.

The MCP interface intentionally does not expose listing, reading, acknowledgement, deletion, or editing of stored transfers. The PWA remains responsible for retrieving pending packages, previewing them, obtaining the user's confirmation, taking its local snapshot, and applying additive changes to `miCocinaV5`.

## Configure ChatGPT

1. Use a private/custom MCP connection with transport **HTTP (Streamable HTTP)**.
2. Server URL: `https://YOUR-WORKER.workers.dev/mcp`.
3. Authentication: bearer token using the Worker secret `API_TOKEN`.
4. Keep the connection private. Never paste the token into chat, source control, screenshots, or this repository.

The actual Worker URL and token are account-specific. Configure them only in the secure ChatGPT connection form.

## Cloudflare deployment

The Worker requires:
- D1 binding named `DB` pointing to the existing Mi Cocina database.
- Production secret `API_TOKEN`.
- Existing `transfers` table from `schema.sql`.

Do not run a database reset or destructive migration. The schema uses `CREATE TABLE IF NOT EXISTS` and an index. Account provisioning, D1 binding, secret entry, and deployment are owner-controlled steps. Deploy only after reviewing and approving the proposed branch.

## Data flow and safety

ChatGPT MCP tool → authenticated Worker → D1 pending inbox → Mi Cocina pulls package → existing transfer screen validates and previews → user confirms → local snapshot → additive write to `miCocinaV5` → remote acknowledgement.

- HTTPS and bearer authentication.
- Strict record validation and a maximum of 500 records per section.
- Idempotent batch IDs.
- No full-backup import and no destructive local-storage operation.
- MCP tools cannot inspect or alter the pending inbox after submission.
- A failed local import is not acknowledged, so it remains available for retry.

Do not send full backups or sensitive medical/identity data. Rotate the API token if exposed.
