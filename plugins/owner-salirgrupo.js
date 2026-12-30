let handler = async (m, { conn, args, usedPrefix }) => {
  if (!args[0]) return m.reply(`Pon el número del grupo\nEjemplo: *${usedPrefix}salirgrupo 3*\n\nPrimero pon *${usedPrefix}grupos*`)
  if (!global.listaGrupos?.length) return m.reply(`Primero pon *${usedPrefix}grupos* para ver la lista`)

  let grupo = global.listaGrupos[parseInt(args[0]) - 1]
  if (!grupo) return m.reply('❌ Ese número no está en la lista')

  await conn.groupLeave(grupo.id)
  global.listaGrupos = global.listaGrupos.filter(g => g.id !== grupo.id)
  return m.reply(`✅ Bot salió de *${grupo.subject}*`)
}

handler.help = ['salirgrupo']
handler.tags = ['owner']
handler.command = /^salirgrupo$/i
handler.rowner = true

export default handler