let handler = async (m, { conn, usedPrefix, isOwner, isROwner }) => {
  if (!isOwner && !isROwner) return m.reply('❌ No te reconoce como owner')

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

handler.help = ['misgrupos']
handler.tags = ['owner']
handler.command = /^(misgrupos|listagc)$/i

export default handler