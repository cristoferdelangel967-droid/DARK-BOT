import { downloadMediaMessage } from 'baileys'

let handler = async (m, { conn }) => {
  if (!m.quoted) return m.reply('Responde a una foto, video o audio de *ver una vez* con *.ver*')

  try {
    await conn.sendMessage(m.chat, { react: { text: '🕒', key: m.key } })

    let q = await m.getQuotedObj()
    if (!q) q = m.quoted

    let msg = q.message || {}
    
    // Desenvolver todo: ephemeral > viewOnce > media
    if (msg.ephemeralMessage) msg = msg.ephemeralMessage.message
    if (msg.viewOnceMessage) msg = msg.viewOnceMessage.message
    if (msg.viewOnceMessageV2) msg = msg.viewOnceMessageV2.message
    if (msg.viewOnceMessageV2Extension) msg = msg.viewOnceMessageV2Extension.message

    let type = Object.keys(msg)[0]
    
    if (!/imageMessage|videoMessage|audioMessage/.test(type)) {
      return m.reply('No detecté ver una vez. Tipo que llegó: ' + type + '\nTipos: ' + Object.keys(q.message || {}).join(', '))
    }

    // Armar el mensaje falso para que Baileys lo descargue
    let fakeMsg = {
      key: q.key || { remoteJid: m.chat, id: q.id || m.quoted.id, participant: q.sender || m.quoted.sender },
      message: msg
    }

    let buffer = await downloadMediaMessage(
      fakeMsg,
      'buffer',
      {},
      { reuploadRequest: conn.updateMediaMessage }
    )

    if (!buffer?.length) throw new Error('Buffer vacío')

    let caption = msg[type].caption || ''

    if (type === 'imageMessage') {
      await conn.sendMessage(m.chat, { image: buffer, caption }, { quoted: m })
    } else if (type === 'videoMessage') {
      await conn.sendMessage(m.chat, { video: buffer, caption, mimetype: 'video/mp4' }, { quoted: m })
    } else if (type === 'audioMessage') {
      await conn.sendMessage(m.chat, { audio: buffer, mimetype: 'audio/mpeg', ptt: msg[type].ptt || false }, { quoted: m })
    }

    await conn.sendMessage(m.chat, { react: { text: '✅', key: m.key } })

  } catch (e) {
    console.log(e)
    await conn.sendMessage(m.chat, { react: { text: '❌', key: m.key } })
    m.reply('Error al reenviar: ' + e.message)
  }
}

handler.help = ['ver']
handler.tags = ['tools']
handler.command = /^(ver|reenviar|viewonce|vo)$/i

export default handler