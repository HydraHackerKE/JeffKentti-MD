# JeffKentti-MD

Multi-device WhatsApp bot customized for **JeffKentti**, built on Node.js and `@whiskeysockets/baileys` (based on [Knightbot-MD](https://github.com/mruniquehacker/Knightbot-MD)).

## Pre-Enabled Features
- **Anti-Delete** (`data/antidelete.json` → `enabled: true`) — toggle with `.antidelete on` / `.antidelete off`
- **Auto Status View** (`data/autoStatus.json` → `enabled: true`) — toggle with `.autostatus on` / `.autostatus off`
- **Auto Status Like / React** (`data/autoStatus.json` → `reactOn: true`) — toggle with `.autostatus react on` / `.autostatus react off`
- **View-Once Reveal** — `.vv` / `.vv2`
- **Group Moderation** — `.antilink`, `.antibadword`, `.anticall`, `.antitag`, `.antibot`, `.welcome`, `.goodbye`, `.tagall`, `.hidetag`

## Quick Setup
1. Install dependencies:
   ```bash
   npm install --legacy-peer-deps
   ```
2. Copy `.env.example` to `.env` and set `OWNER_NUMBER` and `PHONE_NUMBER` to your WhatsApp number (country code + number, no `+` or spaces).
3. Start the bot:
   ```bash
   npm start
   ```
4. Pair with your WhatsApp app:
   - Check the console for the 8-character **Pairing Code**
   - On your phone: **WhatsApp → Settings → Linked Devices → Link a Device → Link with phone number instead**
   - Enter the code shown in the console.

## Hosting on Botkeep (`botkeep.cloud`)
Tuned for the **Christmas Free** plan (`1.5 GB RAM`, `1 vCore`, `1 GB storage`):
- `npm start` runs with `--max-old-space-size=512 --optimize-for-size` and auto-restarts if RSS exceeds 400 MB.
- `antidelete.js` temp media cleanup triggers at `40 MB` (instead of `200 MB`) to stay within the `1 GB` storage limit.
- Recommended Botkeep setup:
  1. Create a **Node.js** server/project in Botkeep.
  2. Upload the project files (or connect your own private/public GitHub repo) **excluding `node_modules/` and `.git/`**.
  3. Set Environment Variables in Botkeep: `OWNER_NUMBER`, `PHONE_NUMBER`, `BOT_NAME`, `BOT_OWNER`, `PAIRING_CODE=true`.
  4. Start command: `npm start` (Botkeep runs `npm install` automatically; if peer deps warn, use `npm run install:panel`).
  5. Open the live console to grab your 8-character pairing code and link it from WhatsApp on your phone.

> **Important:** Unofficial Baileys bots can trigger WhatsApp account restrictions—test on a spare number if you want zero risk to your main account.
