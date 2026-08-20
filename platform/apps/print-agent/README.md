# PixelStack Local Print Agent

Headless, hardware-level invoice printing for the warehouse. A lightweight Node.js
CLI runs on the warehouse Windows PC (where the printer is physically attached),
polls the Custom API for paid orders whose invoice has not been printed yet, and
prints them **silently** to the selected printer — no browser, no dialogs.

```
Browser → … → Custom API → paid order (print_status = pending)
                                │  GET /api/admin/print-queue   (PRINT_TOKEN)
                                ▼  (atomically marks PRINTED)
                    ┌───────────────────────────────┐
                    │  print-agent run (Windows PC)  │
                    │  poll every 10s → PDF → print  │
                    └───────────────────────────────┘
```

## How it works

| Piece | What it does |
|---|---|
| Custom API `GET /api/admin/print-queue` | Claims paid, unprinted orders with `FOR UPDATE SKIP LOCKED`, marks them `print_status = printed` atomically, returns full invoice JSON (order + items + customer + addresses + payment). Protected by the agent token (`x-print-token` header or `?token=`) or `PRINT_TOKEN` env var. |
| Custom API `POST /api/admin/print-queue/health` | Heartbeat — the CLI pings every 60s so the admin panel shows online/offline state (online if last ping < 90s). Also carries the selected printer name. |
| Custom API `GET /api/admin/print-queue/verify` | Validates token + endpoint during CLI setup. |
| Admin panel `/printers` | "Add Printer Agent" → generates a one-time token + shows the endpoint. Also lists agents with live health, rotates tokens, revokes agents, and shows queue stats. |
| `print-agent` CLI | Polls the queue, generates an A4 PDF invoice (Persian, Vazirmatn font, proper shaping) via `pdfkit`, prints it silently via `pdf-to-printer` (SumatraPDF engine), logs a console line + system beep (`\x07`) per invoice. |

## Setup flow (exactly once)

1. **Admin panel** → **Printers** → **Add Printer Agent** → name it → copy the
   **token** and the **endpoint** (`https://api.pixelstack.cloud/api/admin/print-queue`).
2. **Warehouse PC** (Windows, printer already installed) — copy this whole
   `print-agent` folder to the PC (e.g. `C:\print-agent`, USB drive or a shared
   network folder). Then either:
   - **Easy (non-technical):** double-click **`setup.bat`** — it installs
     dependencies and starts the setup wizard automatically.
   - Or from a terminal inside the folder:
     ```bash
     npx print-agent setup
     ```
   Paste endpoint + token → the CLI verifies them → scans available printers →
   you pick one (or keep the system default).
3. Start the headless agent:
   - **Easy:** double-click **`run.bat`** (keep the window open).
   - Or `npx print-agent run`.
   It polls every 10s, prints invoices silently, and reports health every 60s.

> To auto-start on boot, put a shortcut to `run.bat` in the Windows **Startup**
> folder (`Win+R` → `shell:startup`), or schedule it in Task Scheduler.

## CLI commands

```bash
print-agent setup    # one-time config: endpoint + token + printer selection
print-agent run      # headless polling agent (default command)
print-agent scan     # list printers on this machine
print-agent test     # generate a sample invoice PDF (verify Persian layout)
print-agent status   # show current configuration
```

## Requirements

- **Windows** — `pdf-to-printer` uses the SumatraPDF engine. Non-Windows machines
  still generate the PDF (saved to the temp dir) but do not print.
- Node.js ≥ 18 (LTS recommended).
- A default printer set in Windows (or select one during setup).
- The API must have the `printer_agents` table + `orders.print_status` column
  (apply migrations). Optionally a global `PRINT_TOKEN` env var on the API is
  accepted as a master token.

## Configuration

Stored in `~/.print-agent/config.json` (override with `PRINT_AGENT_CONFIG_DIR`).

| Field | Default | Meaning |
|---|---|---|
| `endpoint` | — | API base URL (or the full `/print-queue` URL) |
| `token` | — | agent token from the admin panel |
| `printerName` | `null` | `null` → system default printer |
| `pollIntervalMs` | `10000` | queue polling interval |
| `healthIntervalMs` | `60000` | heartbeat interval |
| `maxBatch` | `10` | max invoices per poll |
| `keepInvoicesDays` | `7` | local PDF retention |

## Database

- `orders.print_status` (`pending` / `printed`) + `orders.printed_at`
- `printer_agents` (`name`, `token`, `printer_name`, `status`, `last_health_at`, `last_seen_ip`, `revoked_at`)

## Notes

- Invoices are marked `printed` **at claim time** — even if the printer is down,
  the order is considered dispatched so no poller ever re-sends it.
- Rotating a token invalidates the old one immediately (agent goes offline).
- Print jobs are queued to the Windows spooler; the CLI resolves when the job is
  accepted, not when physical printing finishes.