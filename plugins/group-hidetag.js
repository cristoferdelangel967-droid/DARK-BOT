import {generateWAMessageFromContent} from "baileys";

const handler = async (m, {conn, text: textoOriginal, participants, isOwner, isAdmin, groupMetadata}) => {
    if (!isAdmin && !isOwner) return

    let text = (m.text || '').replace(/^(n|notificar|notify|tag)\s*/i, '').trim()
    if (!text && textoOriginal) text = textoOriginal.replace(/^(n|notificar|notify|tag)\s*/i, '').trim()

    let botJid = conn.decodeJid(conn.user.id)
    let botLid = conn.user.lid ? conn.decodeJid(conn.user.lid) : null
    let botParticipant = participants.find(p => {
        let id = conn.decodeJid(p.id)
        let lid = p.lid ? conn.decodeJid(p.lid) : null
        return id === botJid || id === botLid || lid === botJid || lid === botLid
    })
    if (!botParticipant?.admin) return m.reply('[ ℹ️ ] Para utilizar este comando es necesario que el bot sea administrador del grupo.')

    let nombreGrupo = groupMetadata?.subject
    if (!nombreGrupo) {
        try { nombreGrupo = (await conn.groupMetadata(m.chat)).subject } catch { nombreGrupo = 'Grupo' }
    }

    const users = participants.map((u) => conn.decodeJid(u.id));

    // Texto que va a llevar: lo que escribas, o el texto/caption de lo citado
    let textoCitado = m.quoted?.text || m.quoted?.caption || m.quoted?.msg?.caption || ''
    let base = text || textoCitado
    let mensajeFinal = base ? `${base}\n\n> ${nombreGrupo}` : `> ${nombreGrupo}`

    // Si respondes a algo, se copia tal cual sea lo que sea
    if (m.quoted) {
        try {
            let qObj = await m.getQuotedObj()
            let contenido = JSON.parse(JSON.stringify(qObj.message))

            // Desenvolver mensajes temporales / ver una vez
            contenido = desenvolver(contenido)
            let tipo = Object.keys(contenido)[0]
            let inner = contenido[tipo]

            // Poner el texto y etiquetar a todos
            if ('caption' in inner || /image|video|document/.test(tipo)) inner.caption = mensajeFinal
            else if ('text' in inner) inner.text = mensajeFinal
            else if (tipo === 'conversation') contenido[tipo] = mensajeFinal

            if (typeof inner === 'object') {
                inner.contextInfo = { ...(inner.contextInfo || {}), mentionedJid: users }
            }

            let msg = generateWAMessageFromContent(m.chat, contenido, { quoted: m, userJid: conn.user.id })
            await conn.relayMessage(m.chat, msg.message, { messageId: msg.key.id })

            // Sticker/audio/contacto/ubicación no llevan texto, se manda aparte
            if (!('caption' in inner) && !('text' in inner) && tipo !== 'conversation') {
                await conn.sendMessage(m.chat, { text: mensajeFinal, mentions: users }, { quoted: m })
            }
            return
        } catch (e) {
            console.log('Error n citado:', e.message)
            // si falla la copia, cae al envío normal de abajo
        }
    }

    // Si mandas foto/video/etc con caption "n ..."
    let tipoPropio = Object.keys(desenvolver(JSON.parse(JSON.stringify(m.message || {}))))[0] || ''
    if (/image|video|audio|sticker|document/.test(tipoPropio)) {
        try {
            let contenido = desenvolver(JSON.parse(JSON.stringify(m.message)))
            let tipo = Object.keys(contenido)[0]
            let inner = contenido[tipo]
            if ('caption' in inner || /image|video|document/.test(tipo)) inner.caption = mensajeFinal
            inner.contextInfo = { ...(inner.contextInfo || {}), mentionedJid: users }
            let msg = generateWAMessageFromContent(m.chat, contenido, { quoted: m, userJid: conn.user.id })
            await conn.relayMessage(m.chat, msg.message, { messageId: msg.key.id })
            if (!('caption' in inner)) {
                await conn.sendMessage(m.chat, { text: mensajeFinal, mentions: users }, { quoted: m })
            }
            return
        } catch (e) {
            console.log('Error n propio:', e.message)
        }
    }

    // Texto normal
    await conn.sendMessage(m.chat, { text: mensajeFinal, mentions: users }, { quoted: m })
};

function desenvolver(contenido) {
    let tipo = Object.keys(contenido || {})[0]
    if (tipo === 'ephemeralMessage' || tipo === 'viewOnceMessage' || tipo === 'viewOnceMessageV2' || tipo === 'viewOnceMessageV2Extension') {
        return desenvolver(contenido[tipo].message)
    }
    return contenido
}

handler.help = ['hidetag'];
handler.tags = ['group'];
handler.customPrefix = /^(n|notificar|notify|tag)(\s+|$)/i;
handler.command = new RegExp;
handler.group = true;
export default handler;