const settings = require('../settings');

// Returns WhatsApp channel forward metadata pointing ONLY to the configured JeffKentti-MD channel.
// If the numeric @newsletter JID hasn't been resolved yet, returns {} (never links to a third-party channel).
function getChannelContextInfo() {
    const jid = global.channelJid || settings.channelJid || '';
    if (!jid) return undefined;
    return {
        forwardingScore: 1,
        isForwarded: true,
        forwardedNewsletterMessageInfo: {
            newsletterJid: jid,
            newsletterName: settings.botName || 'JeffKentti-MD',
            serverMessageId: -1
        }
    };
}

function getChannelInfo() {
    const contextInfo = getChannelContextInfo();
    return contextInfo ? { contextInfo } : {};
}

// Live Proxy so existing `...channelInfo` spreads always reflect the resolved global.channelJid
const channelInfo = new Proxy({}, {
    ownKeys() {
        return getChannelContextInfo() ? ['contextInfo'] : [];
    },
    getOwnPropertyDescriptor(target, prop) {
        if (prop === 'contextInfo') {
            const ctx = getChannelContextInfo();
            if (!ctx) return undefined;
            return { enumerable: true, configurable: true, value: ctx };
        }
        return undefined;
    },
    get(target, prop) {
        if (prop === 'contextInfo') return getChannelContextInfo();
        return undefined;
    }
});

module.exports = {
    channelInfo,
    getChannelInfo,
    getChannelContextInfo
};
