require('dotenv').config();

const settings = {
  packname: process.env.BOT_NAME || 'JeffKentti-MD',
  author: process.env.BOT_OWNER || 'JeffKentti',
  botName: process.env.BOT_NAME || 'JeffKentti-MD',
  botOwner: process.env.BOT_OWNER || 'JeffKentti', // Your name
  // Leave blank to auto-assign whoever links the device as owner, or set PHONE_NUMBER / OWNER_NUMBER
  ownerNumber: (process.env.OWNER_NUMBER || process.env.PHONE_NUMBER || '').replace(/[^0-9]/g, ''),
  giphyApiKey: process.env.GIPHY_API_KEY || 'qnl7ssQChTdPjsKta2Ax2LMaGXz303tq',
  commandMode: process.env.COMMAND_MODE || "public",
  maxStoreMessages: 20, 
  storeWriteInterval: 10000,
  description: "JeffKentti-MD - anti-delete, auto status view & like, group management, and automation.",
  version: "3.0.8",
  // Official JeffKentti-MD WhatsApp Channel (invite URL + optional numeric @newsletter JID)
  channelLink: process.env.CHANNEL_LINK || "https://whatsapp.com/channel/0029Vb9kA8oBvvsm2FDNCB40",
  channelJid: process.env.CHANNEL_JID || "",
  // Points to your own JeffKentti-MD repo (override via UPDATE_ZIP_URL if needed)
  updateZipUrl: process.env.UPDATE_ZIP_URL || "https://github.com/geoffryndiritu99-blip/JeffKentti-MD/archive/refs/heads/main.zip",
  // Media / Knight API (song, video, cards, etc.)
  knightApiUrl: process.env.KNIGHT_API_URL || 'https://knightbotapi.stream',
  knightApiKey: process.env.KNIGHT_API_KEY || 'knight',
  mediaApiUrl: process.env.MEDIA_API_URL || 'https://knightbotapi.stream',
  mediaApiKey: process.env.MEDIA_API_KEY || 'knight',
  princeApiUrl: process.env.PRINCE_API_URL || 'https://api.princetechn.com',
  princeApiKey: process.env.PRINCE_API_KEY || 'prince',
};

module.exports = settings;
