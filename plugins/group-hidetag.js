import {generateWAMessageFromContent} from "baileys";
import * as fs from 'fs';

const handler = async (m, {conn, text: textoOriginal, participants, isOwner, isAdmin, groupMetadata}) => {
    // Solo admins y owner, a los demás los ignora en silencio
    if (!isAdmin && !isOwner) return

    // Quitar la palabra n/tag/notificar/notify del inicio
    let text = (m.text || '').replace(/^(n|notificar|notify|tag)\s*/i, '').trim()
    // Si viene como caption de foto/video, el texto ya viene limpio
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
    let pieGrupo = `\n\n📌 *Grupo:* ${nombreGrupo}`

    const idioma = global.db.data.users[m.sender]?.language || global.defaultLenguaje;
    const _translate = JSON.parse(fs.readFileSync(`./src/languages/${idioma}.json`))
    const tradutor = _translate.plugins.group_hidetag
    const users = participants.map((u) => conn.decodeJid(u.id));
    const isDocumentMessage = m.message.documentMessage || (m.quoted && m.quoted.mtype === 'documentMessage');
    
    if (isDocumentMessage) {
        try {
            const q = m.quoted ? m.quoted : m || m.text || m.sender;
            const c = m.quoted ? await m.getQuotedObj() : m.msg || m.text || m.sender;
            const msg = conn.cMod(m.chat, generateWAMessageFromContent(m.chat, {[m.quoted ? q.mtype : 'extendedTextMessage']: m.quoted ? c.message[q.mtype] : {text: '' || c}}, {quoted: m, userJid: conn.user.id}), (text || q.text || '') + pieGrupo, conn.user.jid, {mentions: users});
            await conn.relayMessage(m.chat, msg.message, {messageId: msg.key.id});
            return;
        } catch {
        }
    }
    
    let htextos = text;
    if (!htextos) {
        if (m.message.imageMessage?.caption) {
            htextos = m.message.imageMessage.caption.replace(/^(n|notificar|notify|tag)\s*/i, '');
        } else if (m.message.videoMessage?.caption) {
            htextos = m.message.videoMessage.caption.replace(/^(n|notificar|notify|tag)\s*/i, '');
        } else {
            htextos = tradutor.texto1;
        }
    }
    if (m.message.imageMessage) {
        const mediax = await m.download();
        await conn.sendMessage(m.chat, {image: mediax, mentions: users, caption: htextos + pieGrupo}, {quoted: m});
    } else if (m.message.videoMessage) {
        const mediax = await m.download();
        await conn.sendMessage(m.chat, {video: mediax, mentions: users, mimetype: 'video/mp4', caption: htextos + pieGrupo}, {quoted: m});
    } else if (m.message.audioMessage) {
        const mediax = await m.download();
        await conn.sendMessage(m.chat, {audio: mediax, mentions: users, mimetype: 'audio/mpeg', fileName: `Hidetag.mp3`}, {quoted: m});
        await conn.sendMessage(m.chat, {text: htextos + pieGrupo, mentions: users}, {quoted: m});
    } else if (m.message.stickerMessage) {
        const mediax = await m.download();
        await conn.sendMessage(m.chat, {sticker: mediax, mentions: users}, {quoted: m});
        await conn.sendMessage(m.chat, {text: htextos + pieGrupo, mentions: users}, {quoted: m});
    } else if (m.message.documentMessage) {
        const mediax = await m.download();
        await conn.sendMessage(m.chat, {document: mediax, mentions: users, mimetype: m.message.documentMessage.mimetype, fileName: m.message.documentMessage.fileName || 'Hidetag_document', caption: htextos + pieGrupo}, {quoted: m});
    } else if (m.quoted) {
        const quoted = m.quoted;
        const mime = (quoted.msg || quoted).mimetype || '';
        const isMedia = /image|video|sticker|audio|document/.test(mime);
        if (!htextos || htextos === tradutor.texto1) {
            if (quoted.text) {
                htextos = quoted.text;
            } else if (quoted.caption) {
                htextos = quoted.caption;
            } else if (quoted.msg?.caption) {
                htextos = quoted.msg.caption;
            } else {
                htextos = tradutor.texto1;
            }
        }
        if ((isMedia && quoted.mtype === 'imageMessage')) {
            const mediax = await quoted.download?.();
            await conn.sendMessage(m.chat, {image: mediax, mentions: users, caption: htextos + pieGrupo}, {quoted: m});
        } else if ((isMedia && quoted.mtype === 'videoMessage')) {
            const mediax = await quoted.download?.();
            await conn.sendMessage(m.chat, {video: mediax, mentions: users, mimetype: 'video/mp4', caption: htextos + pieGrupo}, {quoted: m});
        } else if ((isMedia && quoted.mtype === 'audioMessage')) {
            const mediax = await quoted.download?.();
            await conn.sendMessage(m.chat, {audio: mediax, mentions: users, mimetype: 'audio/mpeg', fileName: `Hidetag.mp3`}, {quoted: m});
            await conn.sendMessage(m.chat, {text: htextos + pieGrupo, mentions: users}, {quoted: m});
        } else if ((isMedia && quoted.mtype === 'stickerMessage')) {
            const mediax = await quoted.download?.();
            await conn.sendMessage(m.chat, {sticker: mediax, mentions: users}, {quoted: m});
            await conn.sendMessage(m.chat, {text: htextos + pieGrupo, mentions: users}, {quoted: m});
        } else if ((isMedia && quoted.mtype === 'documentMessage')) {
            const mediax = await quoted.download?.();
            await conn.sendMessage(m.chat, {document: mediax, mentions: users, mimetype: quoted.mimetype, fileName: quoted.fileName || 'Hidetag_document', caption: htextos + pieGrupo}, {quoted: m});
        } else {
        await conn.sendMessage(m.chat, { text: htextos + pieGrupo, mentions: users }, { quoted: m });
        }
    } else {
        await conn.sendMessage(m.chat, { text: htextos + pieGrupo, mentions: users }, { quoted: m});
    }
};

handler.help = ['hidetag'];
handler.tags = ['group'];
// Sin punto: n, tag, notificar, notify al inicio del mensaje
handler.customPrefix = /^(n|notificar|notify|tag)(\s+|$)/i;
handler.command = new RegExp;
handler.group = true;
export default handler;