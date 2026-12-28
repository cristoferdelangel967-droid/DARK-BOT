let handler = async (m, { conn, participants }) => {
  if (!m.isGroup) return m.reply('Este comando solo es para grupos')

  let botJid = conn.user.jid
  let ownerJid = m.sender // tú, porque solo owner lo puede usar

  // Saca a todos menos al bot y a ti
  let users = participants
    .map(p => p.id)
    .filter(id => id !== botJid && id !== ownerJid)

  if (users.length === 0) return m.reply('No hay nadie para sacar')

  await m.reply(`Sacando a ${users.length} miembros...`)

  for (let user of users) {
    try {
      await conn.groupParticipantsUpdate(m.chat, [user], 'remove')
      // Pausa para que WhatsApp no te banee el número del bot
      await new Promise(resolve => setTimeout(resolve, 1000))
    } catch (e) {
      console.log('No pude sacar a', user)
    }
  }

  await m.reply('Listo, grupo vacío.')
}

handler.help = ['kickall']
handler.tags = ['grupo']
handler.command = /^kickall$/i
handler.group = true
handler.botAdmin = true
handler.owner = true // <-- Solo tú

export default handler