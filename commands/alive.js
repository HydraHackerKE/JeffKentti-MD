const settings = require("../settings");
async function aliveCommand(sock, chatId, message) {
    try {
        const message1 = `*🤖 ${settings.botName || 'JeffKentti-MD'} is Active!*\n\n` +
                       `*Version:* ${settings.version}\n` +
                       `*Owner:* ${settings.botOwner || 'JeffKentti'}\n` +
                       `*Status:* Online\n` +
                       `*Mode:* ${settings.commandMode || 'public'}\n\n` +
                       `*🌟 Features:*\n` +
                       `• Anti-Delete Recovery\n` +
                       `• Auto Status View & React\n` +
                       `• View-Once Media Saver\n` +
                       `• Group Management & Antilink\n` +
                       `• Fun & Utility Commands\n\n` +
                       `Type *.menu* for full command list`;

        const { getChannelInfo } = require('../lib/messageConfig');
        await sock.sendMessage(chatId, {
            text: message1,
            ...getChannelInfo()
        }, { quoted: message });
    } catch (error) {
        console.error('Error in alive command:', error);
        await sock.sendMessage(chatId, { text: 'Bot is alive and running!' }, { quoted: message });
    }
}

module.exports = aliveCommand;