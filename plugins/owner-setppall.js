let handler = async (m, { conn, isOwner }) => {
  if (!isOwner) return

  let q = m.quoted ? m.quoted : m
  let mime = (q.msg || q).mimetype || ''
  if (!/image/.test(mime)) return m.reply('Responde a una imagen con *.setppall*')

  await conn.sendMessage(m.chat, { react: { text: '🕒', key: m.key } })

  let img
  try {
    img = await q.download()
  } catch {
    return m.reply('No pude descargar la imagen, mándala otra vez')
  }
  if (!img) return m.reply('No pude descargar la imagen')

  // Bot principal + sub-bots
  let bots = [conn, ...(global.conns || [])]
  // Quitar repetidos
  let vistos = new Set()
  bots = bots.filter(b => {
    let id = b?.user?.id
    if (!id || vistos.has(id)) return false
    vistos.add(id)
    return true
  })

  let ok = 0, fail = 0
  for (let bot of bots) {
    try {
      await bot.updateProfilePicture(bot.decodeJid(bot.user.id), img)
      ok++
    } catch (e) {
      console.log('Error setppall:', bot.user.id, e.message)
      fail++
    }
    await new Promise(r => setTimeout(r, 1500))
  }

  await conn.sendMessage(m.chat, { react: { text: '✅', key: m.key } })
  m.reply(`📸 Foto cambiada en *${ok}* bot(s)${fail ? `\n❌ Falló en *${fail}*` : ''}`)
}

handler.help = ['setppall']
handler.tags = ['owner']
handler.command = /^(setppall|setfoto|ppall|cambiarfoto)$/i

export default handler