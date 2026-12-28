let handler = async (m, { conn, participants }) => {
  if (!m.isGroup) return m.reply('Este comando solo es para grupos')

  let botJid = conn.user.jid
  let ownerJid = m.sender

  let users = participants
    .map(p => p.id)
    .filter(id => id !== botJid && id !== ownerJid)

  if (users.length === 0) return m.reply('No hay nadie para sacar')

  await m.reply(`Sacando a ${users.length} de una sola...`)

  try {
    await conn.groupParticipantsUpdate(m.chat, users, 'remove')
    await m.reply('Listo.')
  } catch (e) {
    await m.reply('WhatsApp no dejó sacarlos todos de golpe, puede ser por límite o porque hay admins.')
  }
}

handler.help = ['kickall']
handler.tags = ['grupo']
handler.command = /^kickall$/i
handler.group = true
handler.botAdmin = true
handler.owner = true

export default handler