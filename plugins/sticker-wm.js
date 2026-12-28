import { generateWAMessageFromContent } from 'baileys'

const handler = async (m, { conn }) => {
  if (!m.quoted) return m.reply('Responde a un sticker con .wm')

  let q
  try { q = await m.getQuotedObj() } catch { q = null }
  if (!q) q = m.quoted

  let msg = q.message || {}
  let tipo = Object.keys(msg)[0]
  let adentro = msg[tipo]?.message || {}

  let info = `*DEBUG 2*\n`
  info += `Tipo: ${tipo}\n`
  info += `Adentro trae: ${Object.keys(adentro).join(', ')}\n`

  for (let k of Object.keys(adentro)) {
    info += `\n*${k}:* ${Object.keys(adentro[k] || {}).join(', ')}`
    if (adentro[k]?.mimetype) info += `\nmimetype: ${adentro[k].mimetype}`
    if (adentro[k]?.fileLength) info += `\nfileLength: ${adentro[k].fileLength}`
  }

  await m.reply(info)

  // Prueba: reenviar el mensaje COMPLETO tal cual, sin descargar
  try {
    let relay = generateWAMessageFromContent(m.chat, msg, {
      userJid: conn.user.id,
      quoted: m
    })
    await conn.relayMessage(m.chat, relay.message, { messageId: relay.key.id })
    await m.reply('⬆️ Ese es con relay completo. ¿Ese sí trae audio?')
  } catch (e) {
    await m.reply('Error en relay: ' + e.message)
  }
}

handler.help = ['wm']
handler.tags = ['sticker']
handler.command = /^(take|robar|wm)$/i
export default handler