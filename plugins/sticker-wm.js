const handler = async (m, { conn }) => {
  if (!m.quoted) return m.reply('Responde a un sticker con .wm')

  let q = await m.getQuotedObj().catch(() => null) || m.quoted
  let msg = q.message || {}
  let tipo = Object.keys(msg)[0] || q.mtype
  let datos = msg[tipo] || q.msg || {}

  let img = await m.quoted.download().catch(() => null)

  let info = `*DEBUG STICKER*\n`
  info += `Tipo: ${tipo}\n`
  info += `mtype: ${q.mtype}\n`
  info += `mimetype: ${datos.mimetype || q.mimetype}\n`
  info += `isAnimated: ${datos.isAnimated}\n`
  info += `isAvatar: ${datos.isAvatar}\n`
  info += `fileLength: ${datos.fileLength}\n`
  info += `Buffer: ${img ? img.length + ' bytes' : 'no descargó'}\n`
  info += `Header: ${img ? img.subarray(0, 16).toString('hex') : '-'}\n`
  info += `Claves: ${Object.keys(datos).join(', ')}`

  await m.reply(info)

  // Prueba 1: mandar el buffer tal cual, sin tocar NADA
  if (img) {
    await conn.sendMessage(m.chat, { sticker: img }, { quoted: m })
    await m.reply('⬆️ Ese de arriba es SIN tocar. ¿Ese sí trae audio o también mudo?')
  }
}

handler.help = ['wm']
handler.tags = ['sticker']
handler.command = /^(take|robar|wm)$/i
export default handler