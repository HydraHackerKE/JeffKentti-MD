/**
 * Knight Bot - A WhatsApp Bot
 * Copyright (c) 2024 Professor
 * 
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the MIT License.
 * 
 * Credits:
 * - Baileys Library by @adiwajshing
 * - Pair Code implementation inspired by TechGod143 & DGXEON
 */
require('./settings')
const { Boom } = require('@hapi/boom')
const { getChannelInfo } = require('./lib/messageConfig')
const fs = require('fs')
const chalk = require('chalk')
const FileType = require('file-type')
const path = require('path')
const axios = require('axios')
const { handleMessages, handleGroupParticipantUpdate, handleStatus } = require('./main');
const { handleAntibotDetection } = require('./commands/antibot');
const PhoneNumber = require('awesome-phonenumber')
const { imageToWebp, videoToWebp, writeExifImg, writeExifVid } = require('./lib/exif')
const { smsg, isUrl, generateMessageTag, getBuffer, getSizeMedia, fetch, await, sleep, reSize } = require('./lib/myfunc')
const {
    default: makeWASocket,
    useMultiFileAuthState,
    DisconnectReason,
    fetchLatestBaileysVersion,
    generateForwardMessageContent,
    prepareWAMessageMedia,
    generateWAMessageFromContent,
    generateMessageID,
    downloadContentFromMessage,
    jidDecode,
    proto,
    jidNormalizedUser,
    makeCacheableSignalKeyStore,
    delay,
    Browsers
} = require("@whiskeysockets/baileys")
const viewOnce = require('./lib/viewOnce')
const NodeCache = require("node-cache")
// Using a lightweight persisted store instead of makeInMemoryStore (compat across versions)
const pino = require("pino")
const readline = require("readline")
const { parsePhoneNumber } = require("libphonenumber-js")
const { PHONENUMBER_MCC } = require('@whiskeysockets/baileys/lib/Utils/generics')
const { rmSync, existsSync } = require('fs')
const { join } = require('path')

// Import lightweight store
const store = require('./lib/lightweight_store')

// Initialize store
store.readFromFile()
const settings = require('./settings')
setInterval(() => store.writeToFile(), settings.storeWriteInterval || 10000)

// Memory optimization - Force garbage collection if available
setInterval(() => {
    if (global.gc) {
        global.gc()
        console.log('🧹 Garbage collection completed')
    }
}, 60_000) // every 1 minute

// Memory monitoring - Soft GC above 340MB, clean restart only above 450MB
setInterval(() => {
    const used = process.memoryUsage().rss / 1024 / 1024
    if (used > 340 && global.gc) {
        global.gc()
    }
    if (used > 450) {
        console.log(`⚠️ RAM too high (${used.toFixed(0)}MB > 450MB), restarting bot...`)
        process.exit(1) // Panel will auto-restart
    }
}, 30_000) // check every 30 seconds

let phoneNumber = (process.env.PHONE_NUMBER || process.env.OWNER_NUMBER || settings.ownerNumber || "").replace(/[^0-9]/g, "")
let owner = JSON.parse(fs.readFileSync('./data/owner.json'))

global.botname = (settings.botName || "JEFFKENTTI-MD").toUpperCase()
global.themeemoji = "•"
// Pairing code is enabled by default so users only need to enter their number & link
const pairingCode = process.env.PAIRING_CODE !== 'false'
const useMobile = process.argv.includes("--mobile")

// Works in both interactive terminals and piped cloud panel consoles (Botkeep, Pterodactyl, etc.)
const askPhoneNumber = (text) => new Promise((resolve) => {
    const promptRl = readline.createInterface({ input: process.stdin, output: process.stdout })
    promptRl.question(text, (answer) => {
        promptRl.close()
        resolve(answer)
    })
})


async function startXeonBotInc() {
    try {
        let { version, isLatest } = await fetchLatestBaileysVersion()
        const { state, saveCreds } = await useMultiFileAuthState(`./session`)
        const msgRetryCounterCache = new NodeCache()

        // Resolve pairing phone number BEFORE opening the socket so it never times out while waiting for input
        let pairingPhoneNumber = ''
        if (pairingCode && !state.creds.registered) {
            if (useMobile) throw new Error('Cannot use pairing code with mobile api')
            if (!!global.phoneNumber) {
                pairingPhoneNumber = String(global.phoneNumber)
            } else if (process.env.PHONE_NUMBER || process.env.OWNER_NUMBER || settings.ownerNumber) {
                pairingPhoneNumber = String(process.env.PHONE_NUMBER || process.env.OWNER_NUMBER || settings.ownerNumber)
            } else {
                const pnCheck = require('awesome-phonenumber')
                while (!pairingPhoneNumber) {
                    const input = await askPhoneNumber(chalk.bgBlack(chalk.greenBright(`\nEnter your WhatsApp number to link (country code + number, no + or spaces)\nExample: 254712345678 : `)))
                    const cleaned = String(input || '').replace(/[^0-9]/g, '')
                    if (cleaned && pnCheck('+' + cleaned).isValid()) {
                        pairingPhoneNumber = cleaned
                    } else {
                        console.log(chalk.red('❌ Invalid phone number. Try again without + or spaces (e.g., 254712345678).'))
                    }
                }
            }
            pairingPhoneNumber = pairingPhoneNumber.replace(/[^0-9]/g, '')
            const pn = require('awesome-phonenumber');
            if (!pn('+' + pairingPhoneNumber).isValid()) {
                console.log(chalk.red('Invalid phone number in PHONE_NUMBER/OWNER_NUMBER. Use full international format without + or spaces (e.g., 254712345678).'));
                process.exit(1);
            }
            global.phoneNumber = pairingPhoneNumber
            if (!settings.ownerNumber) settings.ownerNumber = pairingPhoneNumber
        }

        const XeonBotInc = makeWASocket({
            version,
            logger: pino({ level: 'silent' }),
            printQRInTerminal: false,
            // WhatsApp only delivers view-once media to Android identities; pair as web, then switch
            browser: state.creds.registered ? Browsers.android('13') : ["Ubuntu", "Chrome", "20.0.04"],
            auth: {
                creds: state.creds,
                keys: makeCacheableSignalKeyStore(state.keys, pino({ level: "fatal" }).child({ level: "fatal" })),
            },
            markOnlineOnConnect: true,
            generateHighQualityLinkPreview: true,
            syncFullHistory: false,
            getMessage: async (key) => {
                let jid = jidNormalizedUser(key.remoteJid)
                let msg = await store.loadMessage(jid, key.id)
                return msg?.message || ""
            },
            msgRetryCounterCache,
            defaultQueryTimeoutMs: 60000,
            connectTimeoutMs: 60000,
            keepAliveIntervalMs: 10000,
        })

        // Save credentials when they update
        XeonBotInc.ev.on('creds.update', saveCreds)

    store.bind(XeonBotInc.ev)

    // Message handling
    XeonBotInc.ev.on('messages.upsert', async chatUpdate => {
        try {
            for (const m of chatUpdate.messages) viewOnce.cacheViewOnce(m) // download view-once media on arrival, before the key is gone
            const mek = chatUpdate.messages[0]
            if (!mek.message) return
            mek.message = (Object.keys(mek.message)[0] === 'ephemeralMessage') ? mek.message.ephemeralMessage.message : mek.message
            if (mek.key && mek.key.remoteJid === 'status@broadcast') {
                await handleStatus(XeonBotInc, chatUpdate);
                return;
            }
            // In private mode, only block non-group messages (allow groups for moderation)
            // Note: XeonBotInc.public is not synced, so we check mode in main.js instead
            // This check is kept for backward compatibility but mainly blocks DMs
            if (!XeonBotInc.public && !mek.key.fromMe && chatUpdate.type === 'notify') {
                const isGroup = mek.key?.remoteJid?.endsWith('@g.us')
                if (!isGroup) return // Block DMs in private mode, but allow group messages
            }
            // Antibot must run before BAE5 drop — those IDs are exactly other Baileys bots
            if (mek.key?.remoteJid?.endsWith('@g.us') && !mek.key.fromMe) {
                try {
                    await handleAntibotDetection(XeonBotInc, mek)
                } catch (abErr) {
                    console.error('[antibot] upsert hook:', abErr?.message || abErr)
                }
            }
            if (mek.key.id.startsWith('BAE5') && mek.key.id.length === 16) return

            // Clear message retry cache to prevent memory bloat
            if (XeonBotInc?.msgRetryCounterCache) {
                XeonBotInc.msgRetryCounterCache.clear()
            }

            try {
                await handleMessages(XeonBotInc, chatUpdate, true)
            } catch (err) {
                console.error("Error in handleMessages:", err)
                // Only try to send error message if we have a valid chatId
                if (mek.key && mek.key.remoteJid) {
                    await XeonBotInc.sendMessage(mek.key.remoteJid, {
                        text: '❌ An error occurred while processing your message.',
                        ...getChannelInfo()
                    }).catch(console.error);
                }
            }
        } catch (err) {
            console.error("Error in messages.upsert:", err)
        }
    })

    // Add these event handlers for better functionality
    XeonBotInc.decodeJid = (jid) => {
        if (!jid) return jid
        if (/:\d+@/gi.test(jid)) {
            let decode = jidDecode(jid) || {}
            return decode.user && decode.server && decode.user + '@' + decode.server || jid
        } else return jid
    }

    XeonBotInc.ev.on('contacts.update', update => {
        for (let contact of update) {
            let id = XeonBotInc.decodeJid(contact.id)
            if (store && store.contacts) store.contacts[id] = { id, name: contact.notify }
        }
    })

    XeonBotInc.getName = (jid, withoutContact = false) => {
        id = XeonBotInc.decodeJid(jid)
        withoutContact = XeonBotInc.withoutContact || withoutContact
        let v
        if (id.endsWith("@g.us")) return new Promise(async (resolve) => {
            v = store.contacts[id] || {}
            if (!(v.name || v.subject)) v = XeonBotInc.groupMetadata(id) || {}
            resolve(v.name || v.subject || PhoneNumber('+' + id.replace('@s.whatsapp.net', '')).getNumber('international'))
        })
        else v = id === '0@s.whatsapp.net' ? {
            id,
            name: 'WhatsApp'
        } : id === XeonBotInc.decodeJid(XeonBotInc.user.id) ?
            XeonBotInc.user :
            (store.contacts[id] || {})
        return (withoutContact ? '' : v.name) || v.subject || v.verifiedName || PhoneNumber('+' + jid.replace('@s.whatsapp.net', '')).getNumber('international')
    }

    XeonBotInc.public = true

    XeonBotInc.serializeM = (m) => smsg(XeonBotInc, m, store)

        console.log(chalk.cyan(`[JeffKentti-MD] pairing=${pairingCode} registered=${Boolean(state.creds.registered)} phone=${pairingPhoneNumber ? 'set (' + pairingPhoneNumber.slice(0, 5) + '***)' : 'missing'}`))
        let pairingCodeRequested = false

    // Connection handling
    XeonBotInc.ev.on('connection.update', async (s) => {
        const { connection, lastDisconnect, qr } = s

        if (qr && pairingCode && !XeonBotInc.authState.creds.registered && pairingPhoneNumber && !pairingCodeRequested) {
            pairingCodeRequested = true
            try {
                console.log(chalk.yellow(`⏳ Requesting pairing code for ${pairingPhoneNumber.slice(0, 5)}***...`))
                await delay(1500)
                let code = await XeonBotInc.requestPairingCode(pairingPhoneNumber)
                code = code?.match(/.{1,4}/g)?.join("-") || code
                console.log(chalk.black(chalk.bgGreen(`\n================================`)))
                console.log(chalk.black(chalk.bgGreen(`  YOUR PAIRING CODE: ${code}  `)))
                console.log(chalk.black(chalk.bgGreen(`================================\n`)))
                console.log(chalk.yellow(`1. Open WhatsApp on your phone\n2. Go to Settings > Linked Devices\n3. Tap "Link a Device" > "Link with phone number instead"\n4. Enter: ${code}\n`))
            } catch (error) {
                pairingCodeRequested = false
                console.error('Error requesting pairing code:', error?.message || error)
                console.log(chalk.red('Failed to get pairing code. Will retry on next reconnect...'))
            }
        } else if (qr && !pairingCodeRequested) {
            console.log(chalk.yellow('📱 QR Code generated. (Set OWNER_NUMBER & PHONE_NUMBER env vars with PAIRING_CODE=true for a pairing code instead.)'))
        }
        
        if (connection === 'connecting') {
            console.log(chalk.yellow('🔄 Connecting to WhatsApp...'))
        }
        
        if (connection == "open") {
            console.log(chalk.magenta(` `))
            console.log(chalk.yellow(`🌿Connected to => ` + JSON.stringify(XeonBotInc.user, null, 2)))

            const linkedNumber = XeonBotInc.user?.id ? XeonBotInc.user.id.split(':')[0] : ''
            if (!settings.ownerNumber && linkedNumber) {
                settings.ownerNumber = linkedNumber
            }

            // Auto-resolve JeffKentti-MD's numeric @newsletter JID from the channel invite link
            if (!global.channelJid && settings.channelLink) {
                const match = String(settings.channelLink).match(/whatsapp\.com\/channel\/([A-Za-z0-9_-]+)/)
                if (match && typeof XeonBotInc.newsletterMetadata === 'function') {
                    try {
                        const meta = await XeonBotInc.newsletterMetadata('invite', match[1])
                        if (meta?.id) {
                            global.channelJid = meta.id
                            settings.channelJid = meta.id
                            console.log(chalk.cyan(`📢 Channel resolved => ${meta.name || settings.botName} (${meta.id})`))
                        }
                    } catch (chErr) {
                        const errMsg = String(chErr?.message || chErr || '')
                        if (!/not valid JSON/i.test(errMsg)) {
                            console.log(chalk.yellow(`⚠️ Could not auto-resolve channel JID yet: ${errMsg}`))
                        }
                    }
                }
            }

            try {
                const botNumber = linkedNumber + '@s.whatsapp.net';
                await XeonBotInc.sendMessage(botNumber, {
                    text: `🤖 *${settings.botName || 'JeffKentti-MD'}* Connected Successfully!\n\n⏰ Time: ${new Date().toLocaleString()}\n✅ Status: Online and Ready!\n📢 Channel: ${settings.channelLink || ''}`.trim(),
                    ...getChannelInfo()
                });
            } catch (error) {
                console.error('Error sending connection message:', error.message)
            }

            await delay(1999)
            console.log(chalk.yellow(`\n\n                  ${chalk.bold.blue(`[ ${global.botname || 'JEFFKENTTI-MD'} ]`)}\n\n`))
            console.log(chalk.cyan(`< ================================================== >`))
            console.log(chalk.magenta(`\n${global.themeemoji || '•'} BOT NAME: ${settings.botName || 'JeffKentti-MD'}`))
            console.log(chalk.magenta(`${global.themeemoji || '•'} OWNER: ${settings.botOwner || 'JeffKentti'}`))
            console.log(chalk.magenta(`${global.themeemoji || '•'} WA NUMBER: ${settings.ownerNumber || owner}`))
            console.log(chalk.green(`${global.themeemoji || '•'} 🤖 JeffKentti-MD Connected Successfully! ✅`))
            console.log(chalk.blue(`Bot Version: ${settings.version}`))
        }
        
        if (connection === 'close') {
            const statusCode = lastDisconnect?.error?.output?.statusCode
            const errMsg = String(lastDisconnect?.error?.message || lastDisconnect?.error || '')
            const isLoggedOut = statusCode === DisconnectReason.loggedOut || statusCode === 401
            const isConflict =
                statusCode === DisconnectReason.connectionReplaced ||
                statusCode === 440 ||
                /conflict|replaced/i.test(errMsg)
            const shouldReconnect = !isLoggedOut && !isConflict

            console.log(chalk.red(`Connection closed due to ${lastDisconnect?.error}, reconnecting ${shouldReconnect}`))

            if (isConflict) {
                // Another WhatsApp Web / bot instance took the session — do NOT wipe auth
                console.log(chalk.yellow('⚠️ Session conflict: another device/instance connected.'))
                console.log(chalk.yellow('   Stop other `node .` / WhatsApp Web linked sessions, then start the bot once.'))
                return
            }

            if (isLoggedOut) {
                try {
                    rmSync('./session', { recursive: true, force: true })
                    console.log(chalk.yellow('Session folder deleted. Please re-authenticate.'))
                } catch (error) {
                    console.error('Error deleting session:', error)
                }
                console.log(chalk.red('Session logged out. Please re-authenticate.'))
                return
            }

            if (shouldReconnect) {
                // If an unregistered session gets stuck/rejected, clear stale creds automatically so pairing works cleanly
                if (!state.creds.registered && (statusCode === 408 || statusCode === 428 || statusCode === 405)) {
                    for (const f of ['creds.json', 'creds.json.bak']) {
                        const fp = path.join('./session', f)
                        if (existsSync(fp)) {
                            try { rmSync(fp, { force: true }) } catch {}
                        }
                    }
                }
                console.log(chalk.yellow('Reconnecting...'))
                await delay(5000)
                startXeonBotInc()
            }
        }
    })

    // Track recently-notified callers to avoid spamming messages
    const antiCallNotified = new Set();

    // Anticall handler: block callers when enabled
    XeonBotInc.ev.on('call', async (calls) => {
        try {
            const { readState: readAnticallState } = require('./commands/anticall');
            const state = readAnticallState();
            if (!state.enabled) return;
            for (const call of calls) {
                const callerJid = call.from || call.peerJid || call.chatId;
                if (!callerJid) continue;
                try {
                    // First: attempt to reject the call if supported
                    try {
                        if (typeof XeonBotInc.rejectCall === 'function' && call.id) {
                            await XeonBotInc.rejectCall(call.id, callerJid);
                        } else if (typeof XeonBotInc.sendCallOfferAck === 'function' && call.id) {
                            await XeonBotInc.sendCallOfferAck(call.id, callerJid, 'reject');
                        }
                    } catch {}

                    // Notify the caller only once within a short window
                    if (!antiCallNotified.has(callerJid)) {
                        antiCallNotified.add(callerJid);
                        setTimeout(() => antiCallNotified.delete(callerJid), 60000);
                        await XeonBotInc.sendMessage(callerJid, { text: '📵 Anticall is enabled. Your call was rejected and you will be blocked.' });
                    }
                } catch {}
                // Then: block after a short delay to ensure rejection and message are processed
                setTimeout(async () => {
                    try { await XeonBotInc.updateBlockStatus(callerJid, 'block'); } catch {}
                }, 800);
            }
        } catch (e) {
            // ignore
        }
    });

    XeonBotInc.ev.on('group-participants.update', async (update) => {
        await handleGroupParticipantUpdate(XeonBotInc, update);
    });

    XeonBotInc.ev.on('messages.upsert', async (m) => {
        if (m.messages[0].key && m.messages[0].key.remoteJid === 'status@broadcast') {
            await handleStatus(XeonBotInc, m);
        }
    });

    XeonBotInc.ev.on('status.update', async (status) => {
        await handleStatus(XeonBotInc, status);
    });

    XeonBotInc.ev.on('messages.reaction', async (status) => {
        await handleStatus(XeonBotInc, status);
    });

    return XeonBotInc
    } catch (error) {
        console.error('Error in startXeonBotInc:', error)
        await delay(5000)
        startXeonBotInc()
    }
}


// Start the bot with error handling
startXeonBotInc().catch(error => {
    console.error('Fatal error:', error)
    process.exit(1)
})
process.on('uncaughtException', (err) => {
    console.error('Uncaught Exception:', err)
})

process.on('unhandledRejection', (err) => {
    console.error('Unhandled Rejection:', err)
})

let file = require.resolve(__filename)
fs.watchFile(file, () => {
    fs.unwatchFile(file)
    console.log(chalk.redBright(`Update ${__filename}`))
    delete require.cache[file]
    require(file)
})