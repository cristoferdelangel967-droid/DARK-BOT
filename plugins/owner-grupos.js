let handler = async (m, { conn, usedPrefix, isOwner, isROwner }) => {
  if (!isOwner && !isROwner) return m.reply('❌ No te reconoce como owner')

  await m.reply('⏳ Buscando grupos...')

  try {
    let grupos = await Promise.race([
      conn.groupFetchAllParticipating(),
      new Promise((_, reject) => setTimeout(() => reject(new Error('tardó demasiado')), 20000))
    ])

    grupos = Object.values(grupos || {})
      .sort((a, b) => (a.subject || '').localeCompare(b.subject || ''))

    if (!grupos.length) return m.reply('El bot no está en ningún grupo')

    global.listaGrupos = grupos

    let texto = `📋 *Grupos del bot (${grupos.length})*\n\n`
    grupos.forEach((g, i) => {
      texto += `*${i + 1}.* ${g.subject}\n👥 ${g.participants?.length || 0} miembros\n\n`
    })
    texto += `Para sacarlo de uno:\n*${usedPrefix}salirgrupo <número>*`
    return m.reply(texto.trim())
  } catch (e) {
    console.error('Error en .grupos:', e)
    return m.reply(`❌ Error al buscar grupos: ${e.message}`)
  }
}

handler.help = ['grupos']
handler.tags = ['owner']
handler.command = /^(grupos|listagrupos)$/i
// sin rowner, el chequeo va adentro para que avise

export default handler