const { resolveViewOnce, toPayload } = require('./viewonce');

function getOwnerJid(sock) {
  const raw = sock?.user?.id || '';
  if (!raw) return '';
  return String(raw).split(':')[0].split('@')[0] + '@s.whatsapp.net';
}

function dmJid(sock, message, senderId) {
  const ownerJid = getOwnerJid(sock);
  // Owner running .vv2 in ANY chat (1-on-1 DM or group) always receives media privately in their own Self-Chat
  if (message.key?.fromMe && ownerJid) {
    return ownerJid;
  }
  let jid = senderId || message.key?.participant || message.key?.remoteJid || '';
  if (String(jid).endsWith('@g.us')) {
    jid = message.key?.participant || '';
  }
  return String(jid).replace(/:\d+@/, '@');
}

async function vv2Command(sock, chatId, message, senderId) {
  const ownerJid = getOwnerJid(sock);
  const errorTarget = (message.key?.fromMe && ownerJid) ? ownerJid : chatId;
  const quoteOpt = errorTarget === chatId ? { quoted: message } : undefined;
  const fail = (text) => sock.sendMessage(errorTarget, { text }, quoteOpt);

  try {
    const dest = dmJid(sock, message, senderId);
    if (!dest || dest.endsWith('@g.us') || dest.endsWith('@broadcast')) {
      return fail('❌ Could not find your DM.');
    }

    const got = await resolveViewOnce(sock, chatId, message, 'vv2', errorTarget);
    if (!got) return;

    const payload = toPayload(got);
    if (dest !== chatId) {
      const label = '👁️ *Private View-Once*';
      if (payload.image || payload.video) {
        payload.caption = payload.caption ? `${label}\n${payload.caption}` : label;
      } else {
        await sock.sendMessage(dest, { text: label });
      }
    }

    // Deliver silently to dest ONLY — never send any confirmation into the sender's chat
    await sock.sendMessage(dest, payload);
  } catch (error) {
    console.error('[vv2]', error?.message || error);
    await fail('❌ Error processing view-once message: ' + (error.message || 'Unknown error'));
  }
}

module.exports = vv2Command;
