let handler = async (m, { conn, usedPrefix }) => {
  let grupos = Object.values(await conn.groupFetchAllParticipating())
    .sort((a, b) => (a.subject || '').localeCompare(b.subject || ''))

  if (!grupos.length) return m.reply('El bot no está en ningún grupo')

  global.listaGrupos = grupos

  let texto = `📋 *Grupos del bot (${grupos.length})*\n\n`
  grupos.forEach((g, i) => {
    texto += `*${i + 1}.* ${g.subject}\n👥 ${g.participants?.length || 0} miembros\n\n`
  })
  texto += `Para sacarlo de uno:\n*${usedPrefix}salirgrupo <número>*`
  return m.reply(texto.trim())
}

handler.help = ['grupos']
handler.tags = ['owner']
handler.command = /^grupos$/i
handler.rowner = true

export default handler