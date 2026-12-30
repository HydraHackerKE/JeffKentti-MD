const fs = require('fs');
const path = require('path');
const { unwrapViewOnce, hasMediaKey, getCachedViewOnce, download } = require('../lib/viewOnce');
const isOwnerOrSudo = require('../lib/isOwner');

const CONFIG_PATH = path.join(__dirname, '../data/autovv.json');
const seenIds = new Set();
const SEEN_LIMIT = 200;

function loadAutoVvConfig() {
    try {
        if (!fs.existsSync(CONFIG_PATH)) return { enabled: true };
        const parsed = JSON.parse(fs.readFileSync(CONFIG_PATH, 'utf8'));
        return { enabled: parsed?.enabled !== false };
    } catch {
        return { enabled: true };
    }
}

function saveAutoVvConfig(config) {
    try {
        fs.writeFileSync(CONFIG_PATH, JSON.stringify(config, null, 2) + '\n');
    } catch (err) {
        console.error('[autovv] config save error:', err?.message || err);
    }
}

function getOwnerJid(sock) {
    const raw = sock?.user?.id || '';
    if (!raw) return '';
    return String(raw).split(':')[0].split('@')[0] + '@s.whatsapp.net';
}

async function handleAutoVvCommand(sock, chatId, message, match) {
    const senderId = message.key.participant || message.key.remoteJid;
    const isOwner = await isOwnerOrSudo(senderId, sock, chatId);

    if (!message.key.fromMe && !isOwner) {
        return sock.sendMessage(chatId, { text: '*Only the bot owner can use this command.*' }, { quoted: message });
    }

    const config = loadAutoVvConfig();
    const arg = String(match || '').trim().toLowerCase();

    if (!arg) {
        return sock.sendMessage(chatId, {
            text: `*AUTO VIEW-ONCE SETUP*\n\nCurrent Status: ${config.enabled ? '✅ Enabled' : '❌ Disabled'}\n\nSilently saves incoming view-once photos, videos, and voice notes directly to your own Self-Chat — with zero messages in the sender's chat.\n\n*.autovv on* - Enable\n*.autovv off* - Disable`
        }, { quoted: message });
    }

    if (arg === 'on') {
        config.enabled = true;
    } else if (arg === 'off') {
        config.enabled = false;
    } else {
        return sock.sendMessage(chatId, { text: '*Invalid option. Use .autovv on or .autovv off.*' }, { quoted: message });
    }

    saveAutoVvConfig(config);
    return sock.sendMessage(chatId, { text: `*Auto View-Once ${arg === 'on' ? 'enabled ✅' : 'disabled ❌'}*` }, { quoted: message });
}

async function handleAutoViewOnce(sock, message) {
    try {
        if (!loadAutoVvConfig().enabled) return;
        if (!message?.message || !message.key?.id) return;
        if (message.key.fromMe) return;
        const chatId = message.key.remoteJid || '';
        if (!chatId || chatId === 'status@broadcast') return;

        let m = message.message;
        m = m.ephemeralMessage?.message || m.documentWithCaptionMessage?.message || m;
        const { actualMsg, mtype } = unwrapViewOnce(m);
        if (!actualMsg || !mtype) return;

        const msgId = message.key.id;
        if (seenIds.has(msgId)) return;
        seenIds.add(msgId);
        if (seenIds.size > SEEN_LIMIT) {
            seenIds.delete(seenIds.values().next().value);
        }

        const ownerJid = getOwnerJid(sock);
        if (!ownerJid) return;

        const media = actualMsg[mtype];
        let got = getCachedViewOnce(msgId);
        if (!got && hasMediaKey(media)) {
            const buffer = await download(media, mtype);
            got = { buffer, mtype, caption: media?.caption || '' };
        }
        if (!got?.buffer) return;

        const senderJid = message.key.participant || chatId;
        const senderNum = String(senderJid).split('@')[0].split(':')[0];
        const pushName = message.pushName || senderNum;
        const typeLabel = /video/.test(mtype) ? 'Video' : (/image/.test(mtype) ? 'Image' : 'Audio');
        const origCap = String(got.caption || media?.caption || '').trim();
        const header =
            `👁️ *Auto View-Once (${typeLabel})*\n` +
            `👤 From: ${pushName} (${senderNum})` +
            (chatId.endsWith('@g.us') ? '\n👥 Group chat' : '') +
            (origCap ? `\n💬 Caption: ${origCap}` : '');

        if (/image/.test(mtype)) {
            await sock.sendMessage(ownerJid, { image: got.buffer, caption: header, mimetype: 'image/jpeg' });
        } else if (/video/.test(mtype)) {
            await sock.sendMessage(ownerJid, { video: got.buffer, caption: header, mimetype: 'video/mp4' });
        } else {
            await sock.sendMessage(ownerJid, { text: header });
            await sock.sendMessage(ownerJid, { audio: got.buffer, ptt: true, mimetype: 'audio/ogg; codecs=opus' });
        }
    } catch (err) {
        console.error('[autovv] silent capture failed:', err?.message || err);
    }
}

module.exports = {
    handleAutoVvCommand,
    handleAutoViewOnce,
    loadAutoVvConfig,
};
