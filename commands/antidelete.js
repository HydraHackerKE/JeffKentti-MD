const fs = require('fs');
const path = require('path');
const { tmpdir } = require('os');
const { downloadContentFromMessage } = require('@whiskeysockets/baileys');

const messageStore = new Map();
const CONFIG_PATH = path.join(__dirname, '../data/antidelete.json');
const TEMP_MEDIA_DIR = path.join(__dirname, '../tmp');
const MAX_MEDIA_BYTES = 5 * 1024 * 1024; // 5 MB cap to keep 512 MB hosts stable
const MAX_STORE_ENTRIES = 150; // Prevent unbounded RAM growth

function hasValidMediaKey(mediaMsg) {
    const mk = mediaMsg?.mediaKey;
    if (!mk) return false;
    if (typeof mk === 'string') return mk.length > 0;
    if (typeof mk.length === 'number') return mk.length > 0;
    if (typeof mk.byteLength === 'number') return mk.byteLength > 0;
    return false;
}

function getMediaSize(mediaMsg) {
    const fl = mediaMsg?.fileLength;
    if (fl == null) return 0;
    if (typeof fl === 'number') return fl;
    if (typeof fl === 'string') return Number(fl) || 0;
    if (typeof fl.toNumber === 'function') return fl.toNumber();
    if (typeof fl.low === 'number') return fl.low >>> 0;
    return 0;
}

async function safeDownloadToFile(mediaMsg, type, outPath) {
    if (!hasValidMediaKey(mediaMsg)) return false;
    if (getMediaSize(mediaMsg) > MAX_MEDIA_BYTES) return false;
    let stream;
    try {
        stream = await downloadContentFromMessage(mediaMsg, type);
        let written = 0;
        const ws = fs.createWriteStream(outPath);
        await new Promise((resolve, reject) => {
            stream.on('data', (chunk) => {
                written += chunk.length;
                if (written > MAX_MEDIA_BYTES) {
                    stream.destroy(new Error('media_too_large'));
                    ws.destroy();
                    return;
                }
                if (!ws.write(chunk)) {
                    stream.pause();
                    ws.once('drain', () => stream.resume());
                }
            });
            stream.on('end', () => ws.end());
            stream.on('error', (err) => { ws.destroy(); reject(err); });
            ws.on('finish', resolve);
            ws.on('error', reject);
        });
        return true;
    } catch {
        try { if (fs.existsSync(outPath)) fs.unlinkSync(outPath); } catch {}
        return false;
    }
}

function evictOldestIfNeeded() {
    while (messageStore.size >= MAX_STORE_ENTRIES) {
        const oldestKey = messageStore.keys().next().value;
        if (!oldestKey) break;
        const entry = messageStore.get(oldestKey);
        if (entry?.mediaPath) {
            try { if (fs.existsSync(entry.mediaPath)) fs.unlinkSync(entry.mediaPath); } catch {}
        }
        messageStore.delete(oldestKey);
    }
}

// Ensure tmp dir exists
if (!fs.existsSync(TEMP_MEDIA_DIR)) {
    fs.mkdirSync(TEMP_MEDIA_DIR, { recursive: true });
}

// Function to get folder size in MB
const getFolderSizeInMB = (folderPath) => {
    try {
        const files = fs.readdirSync(folderPath);
        let totalSize = 0;

        for (const file of files) {
            const filePath = path.join(folderPath, file);
            if (fs.statSync(filePath).isFile()) {
                totalSize += fs.statSync(filePath).size;
            }
        }

        return totalSize / (1024 * 1024); // Convert bytes to MB
    } catch (err) {
        console.error('Error getting folder size:', err);
        return 0;
    }
};

// Function to clean temp folder if size exceeds 25MB (tuned for 512MB-1GB cloud containers)
const cleanTempFolderIfLarge = () => {
    try {
        const sizeMB = getFolderSizeInMB(TEMP_MEDIA_DIR);
        
        if (sizeMB > 25) {
            const files = fs.readdirSync(TEMP_MEDIA_DIR);
            for (const file of files) {
                const filePath = path.join(TEMP_MEDIA_DIR, file);
                fs.unlinkSync(filePath);
            }
        }
    } catch (err) {
        console.error('Temp cleanup error:', err);
    }
};

// Start periodic cleanup check every 1 minute
setInterval(cleanTempFolderIfLarge, 60 * 1000);

// Load config
function loadAntideleteConfig() {
    try {
        if (!fs.existsSync(CONFIG_PATH)) return { enabled: false };
        return JSON.parse(fs.readFileSync(CONFIG_PATH));
    } catch {
        return { enabled: false };
    }
}

// Save config
function saveAntideleteConfig(config) {
    try {
        fs.writeFileSync(CONFIG_PATH, JSON.stringify(config, null, 2));
    } catch (err) {
        console.error('Config save error:', err);
    }
}

const isOwnerOrSudo = require('../lib/isOwner');

// Command Handler
async function handleAntideleteCommand(sock, chatId, message, match) {
    const senderId = message.key.participant || message.key.remoteJid;
    const isOwner = await isOwnerOrSudo(senderId, sock, chatId);
    
    if (!message.key.fromMe && !isOwner) {
        return sock.sendMessage(chatId, { text: '*Only the bot owner can use this command.*' }, { quoted: message });
    }

    const config = loadAntideleteConfig();

    if (!match) {
        return sock.sendMessage(chatId, {
            text: `*ANTIDELETE SETUP*\n\nCurrent Status: ${config.enabled ? '✅ Enabled' : '❌ Disabled'}\n\n*.antidelete on* - Enable\n*.antidelete off* - Disable`
        }, {quoted: message});
    }

    if (match === 'on') {
        config.enabled = true;
    } else if (match === 'off') {
        config.enabled = false;
    } else {
        return sock.sendMessage(chatId, { text: '*Invalid command. Use .antidelete to see usage.*' }, {quoted:message});
    }

    saveAntideleteConfig(config);
    return sock.sendMessage(chatId, { text: `*Antidelete ${match === 'on' ? 'enabled' : 'disabled'}*` }, {quoted:message});
}

// Store incoming messages (also handles anti-view-once by forwarding immediately)
async function storeMessage(sock, message) {
    try {
        const config = loadAntideleteConfig();
        if (!config.enabled) return; // Don't store if antidelete is disabled

        if (!message.key?.id) return;
        const remoteJid = message.key.remoteJid || '';
        if (remoteJid === 'status@broadcast' || remoteJid.endsWith('@newsletter')) return;

        const messageId = message.key.id;
        let content = '';
        let mediaType = '';
        let mediaPath = '';
        let isViewOnce = false;

        const sender = message.key.participant || remoteJid;

        // Detect content (including view-once wrappers)
        const viewOnceContainer = message.message?.viewOnceMessageV2?.message || message.message?.viewOnceMessage?.message;
        if (viewOnceContainer) {
            // unwrap view-once content
            if (viewOnceContainer.imageMessage) {
                content = viewOnceContainer.imageMessage.caption || '';
                const candidate = path.join(TEMP_MEDIA_DIR, `${messageId}.jpg`);
                if (await safeDownloadToFile(viewOnceContainer.imageMessage, 'image', candidate)) {
                    mediaType = 'image';
                    mediaPath = candidate;
                }
                isViewOnce = true;
            } else if (viewOnceContainer.videoMessage) {
                content = viewOnceContainer.videoMessage.caption || '';
                const candidate = path.join(TEMP_MEDIA_DIR, `${messageId}.mp4`);
                if (await safeDownloadToFile(viewOnceContainer.videoMessage, 'video', candidate)) {
                    mediaType = 'video';
                    mediaPath = candidate;
                }
                isViewOnce = true;
            }
        } else if (message.message?.conversation) {
            content = message.message.conversation;
        } else if (message.message?.extendedTextMessage?.text) {
            content = message.message.extendedTextMessage.text;
        } else if (message.message?.imageMessage) {
            content = message.message.imageMessage.caption || '';
            const candidate = path.join(TEMP_MEDIA_DIR, `${messageId}.jpg`);
            if (await safeDownloadToFile(message.message.imageMessage, 'image', candidate)) {
                mediaType = 'image';
                mediaPath = candidate;
            }
        } else if (message.message?.stickerMessage) {
            const candidate = path.join(TEMP_MEDIA_DIR, `${messageId}.webp`);
            if (await safeDownloadToFile(message.message.stickerMessage, 'sticker', candidate)) {
                mediaType = 'sticker';
                mediaPath = candidate;
            }
        } else if (message.message?.videoMessage) {
            content = message.message.videoMessage.caption || '';
            const candidate = path.join(TEMP_MEDIA_DIR, `${messageId}.mp4`);
            if (await safeDownloadToFile(message.message.videoMessage, 'video', candidate)) {
                mediaType = 'video';
                mediaPath = candidate;
            }
        } else if (message.message?.audioMessage) {
            const mime = message.message.audioMessage.mimetype || '';
            const ext = mime.includes('mpeg') ? 'mp3' : (mime.includes('ogg') ? 'ogg' : 'mp3');
            const candidate = path.join(TEMP_MEDIA_DIR, `${messageId}.${ext}`);
            if (await safeDownloadToFile(message.message.audioMessage, 'audio', candidate)) {
                mediaType = 'audio';
                mediaPath = candidate;
            }
        }

        if (!content && !mediaPath) return;

        evictOldestIfNeeded();
        messageStore.set(messageId, {
            content,
            mediaType,
            mediaPath,
            sender,
            group: remoteJid.endsWith('@g.us') ? remoteJid : null,
            timestamp: new Date().toISOString()
        });

    } catch (err) {
        console.error('storeMessage error:', err);
    }
}

// Handle message deletion
async function handleMessageRevocation(sock, revocationMessage) {
    try {
        const config = loadAntideleteConfig();
        if (!config.enabled) return;

        const messageId = revocationMessage.message.protocolMessage.key.id;
        const deletedBy = revocationMessage.participant || revocationMessage.key.participant || revocationMessage.key.remoteJid;
        const ownerNumber = sock.user.id.split(':')[0] + '@s.whatsapp.net';

        if (deletedBy.includes(sock.user.id) || deletedBy === ownerNumber) return;

        const original = messageStore.get(messageId);
        if (!original) return;

        const sender = original.sender;
        const senderName = sender.split('@')[0];
        const groupName = original.group ? (await sock.groupMetadata(original.group)).subject : '';

        const time = new Date().toLocaleString('en-US', {
            timeZone: 'Asia/Kolkata',
            hour12: true, hour: '2-digit', minute: '2-digit', second: '2-digit',
            day: '2-digit', month: '2-digit', year: 'numeric'
        });

        let text = `*🔰 ANTIDELETE REPORT 🔰*\n\n` +
            `*🗑️ Deleted By:* @${deletedBy.split('@')[0]}\n` +
            `*👤 Sender:* @${senderName}\n` +
            `*📱 Number:* ${sender}\n` +
            `*🕒 Time:* ${time}\n`;

        if (groupName) text += `*👥 Group:* ${groupName}\n`;

        if (original.content) {
            text += `\n*💬 Deleted Message:*\n${original.content}`;
        }

        await sock.sendMessage(ownerNumber, {
            text,
            mentions: [deletedBy, sender]
        });

        // Media sending
        if (original.mediaType && fs.existsSync(original.mediaPath)) {
            const mediaOptions = {
                caption: `*Deleted ${original.mediaType}*\nFrom: @${senderName}`,
                mentions: [sender]
            };

            try {
                switch (original.mediaType) {
                    case 'image':
                        await sock.sendMessage(ownerNumber, {
                            image: { url: original.mediaPath },
                            ...mediaOptions
                        });
                        break;
                    case 'sticker':
                        await sock.sendMessage(ownerNumber, {
                            sticker: { url: original.mediaPath },
                            ...mediaOptions
                        });
                        break;
                    case 'video':
                        await sock.sendMessage(ownerNumber, {
                            video: { url: original.mediaPath },
                            ...mediaOptions
                        });
                        break;
                    case 'audio':
                        await sock.sendMessage(ownerNumber, {
                            audio: { url: original.mediaPath },
                            mimetype: 'audio/mpeg',
                            ptt: false,
                            ...mediaOptions
                        });
                        break;
                }
            } catch (err) {
                await sock.sendMessage(ownerNumber, {
                    text: `⚠️ Error sending media: ${err.message}`
                });
            }

            // Cleanup
            try {
                fs.unlinkSync(original.mediaPath);
            } catch (err) {
                console.error('Media cleanup error:', err);
            }
        }

        messageStore.delete(messageId);

    } catch (err) {
        console.error('handleMessageRevocation error:', err);
    }
}

module.exports = {
    handleAntideleteCommand,
    handleMessageRevocation,
    storeMessage
};
