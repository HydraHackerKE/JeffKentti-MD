# JeffKentti-MD

Plug-and-play multi-device WhatsApp bot by **JeffKentti**, built on Node.js and `@whiskeysockets/baileys` (based on [Knightbot-MD](https://github.com/mruniquehacker/Knightbot-MD)).

📢 **Official Channel:** https://whatsapp.com/channel/0029Vb9kA8oBvvsm2FDNCB40

## Pre-Enabled Out of the Box
- **Anti-Delete** — `enabled` (`.antidelete on` / `.antidelete off`)
- **Auto Status View** — `enabled` (`.autostatus on` / `.autostatus off`)
- **Auto Status Like / React** — `enabled` (`.autostatus react on` / `.autostatus react off`)
- **Pairing Code Login** — `enabled` (no extra env variables required)
- **View-Once Reveal** — `.vv` / `.vv2`
- **Group Moderation** — `.antilink`, `.antibadword`, `.anticall`, `.antitag`, `.antibot`, `.welcome`, `.goodbye`, `.tagall`, `.hidetag`

## Quick Deploy (Zero Env Setup Required)
1. **Deploy** this repo on Botkeep (or any Node.js `>=18` host — recommended Node `22`, `1 GB+` RAM, `1 GB+` storage) with start command:
   ```bash
   npm start
   ```
2. **Enter your WhatsApp number** (country code + number, no `+` or spaces, e.g., `254712345678`) when prompted in the console — *or* set `PHONE_NUMBER=254712345678` in Environment Variables to skip the prompt.
3. **Link your device:**
   - The console prints your 8-character code (`XXXX-XXXX`), and WhatsApp sends a push notification straight to your phone.
   - Tap the notification (or go to **WhatsApp → Settings → Linked Devices → Link a Device → Link with phone number instead**) and enter the code.

That's it! The linked WhatsApp number is automatically recognized as the bot owner.

## Optional Environment Variables
You do **not** need to configure any of these unless you want to override defaults:
| Variable | Default | Purpose |
| :--- | :--- | :--- |
| `PHONE_NUMBER` | *(prompts in console)* | Auto-request pairing code on startup (no `+` or spaces) |
| `OWNER_NUMBER` | *(linked number)* | Set a different owner number |
| `PAIRING_CODE` | `true` | Set `false` for QR-only mode |
| `BOT_NAME` | `JeffKentti-MD` | Display name in menus & banners |
| `BOT_OWNER` | `JeffKentti` | Owner label in menus & banners |
| `COMMAND_MODE` | `public` | `public` or `private` |

## Botkeep Optimizations
- `npm start` runs with `--max-old-space-size=512 --optimize-for-size` and auto-restarts if RSS exceeds `400 MB`.
- `antidelete.js` cleans `tmp/` automatically above `40 MB` to fit cleanly inside a `1 GB` disk quota.
- Stale unregistered `creds.json` / `creds.json.bak` files are cleaned automatically on `405`/`408`/`428` reconnects.

> **Note:** Unofficial Baileys bots can trigger WhatsApp account restrictions—test on a spare number if you want zero risk to your main account.
