# JeffKentti-MD

Plug-and-play multi-device WhatsApp bot by **JeffKentti**, built on Node.js and `@whiskeysockets/baileys` (based on [Knightbot-MD](https://github.com/mruniquehacker/Knightbot-MD)).

📢 **Official Channel:** https://whatsapp.com/channel/0029Vb9kA8oBvvsm2FDNCB40

## Pre-Enabled Out of the Box
- **Anti-Delete** — `enabled` (`.antidelete on` / `.antidelete off`)
- **Auto Status View** — `enabled` (`.autostatus on` / `.autostatus off`)
- **Auto Status Like / React** — `enabled` (`.autostatus react on` / `.autostatus react off`)
- **Pairing Code Login** — `enabled` (zero extra env variables required)
- **Auto Channel Resolution** — automatically resolves the numeric `@newsletter` JID from `CHANNEL_LINK` on connect so every **View channel** button points to the configured channel
- **View-Once Reveal** — `.vv` / `.vv2`
- **Group Moderation** — `.antilink`, `.antibadword`, `.anticall`, `.antitag`, `.antibot`, `.welcome`, `.goodbye`, `.tagall`, `.hidetag`

## Quick Deploy on Botkeep (`botkeep.cloud`)
1. Click **+ New → Server** *(use **Immediate Free** if Free 24/7 is full)*.
2. **Runtime & Config:**
   - **Type:** `Application` → **Node.js**
   - **Runtime profile:** `22`
   - **Start command:** `npm start`
3. **Source:** Select **GitHub** → **`geoffryndiritu99-blip/JeffKentti-MD`**, branch **`main`**.
4. **Resources:** *(recommended so `npm install` never runs out of memory/disk)*
   - **RAM:** `1024 MB` – `1536 MB`
   - **CPU:** `100%` (`1 vCore`)
   - **Storage:** `1024 MB` (`1 GB`)
5. **Deploy & Pair (no Environment Variables required!):**
   - When the **Console** asks for your WhatsApp number, type your full international number with **no `+` and no spaces** (e.g., `254712345678`).
   - Within a few seconds, the console prints **`YOUR PAIRING CODE: XXXX-XXXX`** and WhatsApp sends a push notification straight to your phone.
   - Tap the notification (or open **WhatsApp → Settings → Linked Devices → Link a Device → Link with phone number instead**) and enter the code.
   - The linked account is automatically recognized as the bot owner!

*(Optional: to skip typing your number in the console on future resets, go to **Environment → Edit Raw .env** and add `PHONE_NUMBER=254712345678`.)*

## Updating Without Losing Your Paired Session
- In Botkeep's **GitHub** tab, always keep **`Merge files`** selected *(never `Replace files`)* so your paired `session/creds.json` stays intact.
- Click **`Check repository` → `Sync repository`**, then restart.
- **If Botkeep's GitHub sync or zip extractor stalls** (*"Infrastructure is temporarily unavailable"*): upload updated `.js` files directly via **`Files`** (check **`Replace existing files with the same name`**), then start the server from **`Overview`**.
- **If uploading a `.zip` from Windows:** do **not** use PowerShell `Compress-Archive` (it writes `\` backslashes that cause `Invalid file path.` on Linux hosts). Create the zip with POSIX forward slashes (`/`) using Python `zipfile`.
- **If pairing gets stuck:** stale unregistered `creds.json` / `creds.json.bak` files are cleaned automatically on `405` / `408` / `428` reconnects.
- **Immediate Free reminder:** renew for free every **4 days** inside the last 24 hours on Botkeep.

## Optional Environment Variables
None of these are required — set them only to override defaults:

| Variable | Default | Purpose |
| :--- | :--- | :--- |
| `PHONE_NUMBER` | *(prompts in console)* | Auto-request pairing code on startup (no `+` or spaces) |
| `OWNER_NUMBER` | *(linked number)* | Set a different owner number |
| `PAIRING_CODE` | `true` | Set `false` for QR-only mode |
| `BOT_NAME` | `JeffKentti-MD` | Display name in menus, `.ping`, and banners |
| `BOT_OWNER` | `JeffKentti` | Owner label in menus & banners |
| `CHANNEL_LINK` | `https://whatsapp.com/channel/0029Vb9kA8oBvvsm2FDNCB40` | Official channel URL auto-resolved for **View channel** buttons |
| `CHANNEL_JID` | *(auto-resolved)* | Optional manual numeric `@newsletter` JID override |
| `COMMAND_MODE` | `public` | `public` or `private` |
| `UPDATE_ZIP_URL` | `https://github.com/geoffryndiritu99-blip/JeffKentti-MD/archive/refs/heads/main.zip` | Source zip for `.update` |

## Botkeep Resource Optimizations
- `npm start` runs with `--max-old-space-size=512 --optimize-for-size` and auto-restarts if RSS exceeds `400 MB`.
- `antidelete.js` cleans `tmp/` automatically above `40 MB` to fit cleanly inside a `1 GB` disk quota.

> **Note:** Unofficial Baileys bots can trigger WhatsApp account restrictions—test on a spare number if you want zero risk to your main account.
