let handler = async (m, { conn, text }) => {
  let q = m.quoted ? m.quoted : m
  let mime = (q.msg || q).mimetype || ''
  let esMedia = /image|video|sticker|audio/.test(mime)

  if (!text && !esMedia) {
    return m.reply('Escribe el aviso\n\nEjemplo: *.aviso Mañana habrá mantenimiento*')
  }

  await conn.sendMessage(m.chat, { react: { text: '🕒', key: m.key } })

  let grupos = Object.values(await conn.groupFetchAllParticipating())

  if (!grupos.length) return m.reply('El bot no está en ningún grupo')

  await m.reply(`📢 Enviando aviso etiquetando a todos en ${grupos.length} grupos...`)

  let media = null
  if (esMedia) {
    try { media = await q.download() } catch {}
  }

  let mensaje = text ? `📢 *AVISO - 𝐃𝐀𝐑𝐊 𝐁𝐎𝐓*\n\n${text}` : `📢 *AVISO - HRZ BOT*`

  let ok = 0
  let fail = 0

  for (let grupo of grupos) {
    let jid = grupo.id
    try {
      // Todos los participantes de ESTE grupo
      let mentions = (grupo.participants || []).map(p => conn.decodeJid(p.id))

      if (media && /image/.test(mime)) {
        await conn.sendMessage(jid, { image: media, caption: mensaje, mentions })
      } else if (media && /video/.test(mime)) {
        await conn.sendMessage(jid, { video: media, caption: mensaje, mimetype: 'video/mp4', mentions })
      } else if (media && /audio/.test(mime)) {
        await conn.sendMessage(jid, { text: mensaje, mentions })
        await conn.sendMessage(jid, { audio: media, mimetype: 'audio/mpeg', ptt: false, mentions })
      } else if (media && /sticker|webp/.test(mime)) {
        await conn.sendMessage(jid, { text: mensaje, mentions })
        await conn.sendMessage(jid, { sticker: media, mentions })
      } else {
        await conn.sendMessage(jid, { text: mensaje, mentions })
      }
      ok++
    } catch (e) {
      console.log('Error aviso en', jid, e.message)
      fail++
    }
    await new Promise(r => setTimeout(r, 1500))
  }

  await conn.sendMessage(m.chat, { react: { text: '✅', key: m.key } })
  m.reply(`✅ *Aviso enviado*\n\nGrupos: ${grupos.length}\nLlegó a: ${ok}\nFalló en: ${fail}`)
}

handler.help = ['aviso <texto>']
handler.tags = ['owner']
handler.command = /^(aviso|bcgrupo|broadcastgrupo)$/i
handler.owner = true

export default handler