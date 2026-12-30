let handler = async (m, { conn, usedPrefix }) => {
  let grupos = Object.values(await conn.groupFetchAllParticipating())
    .sort((a, b) => (a.subject || '').localeCompare(b.subject || ''))

  if (!grupos.length) return m.reply('El bot no está en ningún grupo')

  // Misma caché que usa .salirgrupo
  global.gruposCache ??= {}
  global.gruposCache[m.sender] = { grupos, tiempo: Date.now() }

  let botId = conn.decodeJid?.(conn.user.id) || conn.user.id
  let texto = `📋 *Grupos del bot (${grupos.length})*\n\n`

  for (let i = 0; i < grupos.length; i++) {
    let g = grupos[i]
    let participantes = g.participants || []
    let botEsAdmin = participantes.some(p => (conn.decodeJid?.(p.id) || p.id) === botId && p.admin)
    let estasTu = participantes.some(p => (conn.decodeJid?.(p.id) || p.id) === m.sender)

    texto += `*${i + 1}.* ${g.subject}\n`
    texto += `👥 ${participantes.length} miembros${botEsAdmin ? ' • 👑 Bot admin' : ''}${estasTu ? ' • ✅ Estás tú' : ' • ❌ No estás'}\n`

    if (botEsAdmin) {
      let codigo = await conn.groupInviteCode(g.id).catch(() => null)
      if (codigo) texto += `🔗 https://chat.whatsapp.com/${codigo}\n`
    }
    texto += '\n'
  }

  texto += `Para sacar al bot:\n*${usedPrefix}salirgrupo <número>*`
  return m.reply(texto.trim())
}

handler.help = ['grupos']
handler.tags = ['owner']
handler.command = /^(grupos|listagrupos|grouplist)$/i
handler.rowner = true

export default handler