import { downloadContentFromMessage } from 'baileys'

let handler = async (m, { conn }) => {
  if (!m.quoted) return m.reply('Responde a una foto, video o audio de *ver una vez* con *.ver*')

  try {
    await conn.sendMessage(m.chat, { react: { text: '🕒', key: m.key } })

    // Sacar el mensaje real de adentro del ver una vez
    let q = m.quoted
    let msg = q.message || q.msg || {}

    // Desenvolver viewOnce V1, V2 y V2Extension
    let content = msg.viewOnceMessage?.message ||
                  msg.viewOnceMessageV2?.message ||
                  msg.viewOnceMessageV2Extension?.message ||
                  msg

    let type = Object.keys(content)[0]
    let media = content[type]

    if (!/imageMessage|videoMessage|audioMessage/.test(type)) {
      // Si no lo detectó así, intenta con el download normal del Mystic
      if (q.mtype && /image|video|audio/.test(q.mtype)) {
        let buffer = await q.download()
        if (!buffer) throw new Error('No pude descargar')
        
        if (q.mtype === 'imageMessage') await conn.sendMessage(m.chat, { image: buffer, caption: q.text || '' }, { quoted: m })
        else if (q.mtype === 'videoMessage') await conn.sendMessage(m.chat, { video: buffer, caption: q.text || '' }, { quoted: m })
        else if (q.mtype === 'audioMessage') await conn.sendMessage(m.chat, { audio: buffer, mimetype: 'audio/mpeg', ptt: false }, { quoted: m })
        
        await conn.sendMessage(m.chat, { react: { text: '✅', key: m.key } })
        return
      }
      return m.reply('Eso no es una foto, video o audio de ver una vez')
    }

    // Descargar el media
    let mediaType = type.replace('Message', '') // image, video, audio
    let stream = await downloadContentFromMessage(media, mediaType)
    let buffer = Buffer.from([])
    for await (const chunk of stream) {
      buffer = Buffer.concat([buffer, chunk])
    }

    if (!buffer.length) throw new Error('Archivo vacío, ya expiró el ver una vez')

    let caption = media.caption || ''

    if (type === 'imageMessage') {
      await conn.sendMessage(m.chat, { image: buffer, caption }, { quoted: m })
    } else if (type === 'videoMessage') {
      await conn.sendMessage(m.chat, { video: buffer, caption, mimetype: 'video/mp4' }, { quoted: m })
    } else if (type === 'audioMessage') {
      await conn.sendMessage(m.chat, { audio: buffer, mimetype: 'audio/mpeg', ptt: media.ptt || false }, { quoted: m })
    }

    await conn.sendMessage(m.chat, { react: { text: '✅', key: m.key } })

  } catch (e) {
    console.log(e)
    await conn.sendMessage(m.chat, { react: { text: '❌', key: m.key } })
    m.reply('No pude reenviarlo. Error: ' + e.message + '\n\nOjo: si ya lo abriste en el cel del bot, WhatsApp ya lo borra y no se puede recuperar.')
  }
}

handler.help = ['ver']
handler.tags = ['tools']
handler.command = /^(ver|reenviar|viewonce|vo)$/i

export default handler