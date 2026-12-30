let handler = async (m, { conn, args, usedPrefix, command }) => {
  if (command === 'grupos') {
    let grupos = Object.values(await conn.groupFetchAllParticipating())
      .sort((a, b) => (a.subject || '').localeCompare(b.subject || ''))

    if (!grupos.length) return m.reply('El bot no está en ningún grupo')

    // Guardar la lista para usarla con .salirgrupo <número>
    global.gruposCache ??= {}
    global.gruposCache[m.sender] = { grupos, tiempo: Date.now() }

    let texto = `📋 *Grupos del bot (${grupos.length})*\n\n`
    grupos.forEach((g, i) => {
      texto += `*${i + 1}.* ${g.subject}\n👥 ${g.participants?.length || 0} miembros\n\n`
    })
    texto += `Para sacar al bot:\n*${usedPrefix}salirgrupo <número>*`
    return m.reply(texto.trim())
  }

  if (command === 'salirgrupo') {
    if (!args[0]) return m.reply(`Uso: *${usedPrefix}salirgrupo <número>*\nPrimero pon *${usedPrefix}grupos* para ver la lista`)

    let jid, nombre

    // Si puso el link de invitación
    let codigo = args[0].match(/chat\.whatsapp\.com\/([A-Za-z0-9]+)/)?.[1]
    if (codigo) {
      let info = await conn.groupGetInviteInfo(codigo).catch(() => null)
      if (!info) return m.reply('❌ No pude obtener info de ese link')
      jid = info.id
      nombre = info.subject
    }
    // Si puso el ID del grupo directo
    else if (args[0].endsWith('@g.us')) {
      jid = args[0]
      nombre = (await conn.groupMetadata(jid).catch(() => ({}))).subject || jid
    }
    // Si puso un número de la lista
    else {
      let cache = global.gruposCache?.[m.sender]
      if (!cache || Date.now() - cache.tiempo > 5 * 60 * 1000) {
        return m.reply(`La lista ya venció, pon *${usedPrefix}grupos* otra vez`)
      }
      let grupo = cache.grupos[parseInt(args[0]) - 1]
      if (!grupo) return m.reply('❌ Ese número no está en la lista')
      jid = grupo.id
      nombre = grupo.subject
    }

    await conn.groupLeave(jid)
    return m.reply(`✅ Bot salió de *${nombre}*`)
  }
}

handler.help = ['grupos', 'salirgrupo']
handler.tags = ['owner']
handler.command = /^(grupos|salirgrupo|leavegc)$/i
handler.rowner = true

export default handler