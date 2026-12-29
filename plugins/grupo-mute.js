let handler = async (m, { conn, command, participants, isAdmin, isOwner }) => {
  if (!isAdmin && !isOwner) return m.reply('❌ Solo admins o el owner pueden usar este comando')

  let chat = global.db.data.chats[m.chat]
  if (!chat.mutedUsers) chat.mutedUsers = []

  if (/^(unmuteall|desmutear-todos)$/i.test(command)) {
    chat.mutedUsers = []
    return m.reply('🔊 Todos desmuteados')
  }

  if (/^mutados$/i.test(command)) {
    if (!chat.mutedUsers.length) return m.reply('No hay nadie muteado')
    let unicos = [...new Set(chat.mutedUsers.filter(j => j.endsWith('@s.whatsapp.net')))]
    return m.reply('🔇 *Muteados:*\n' + unicos.map(j => '@' + j.split('@')[0]).join('\n'), null, { mentions: unicos })
  }

  let who
  if (m.mentionedJid && m.mentionedJid[0]) who = m.mentionedJid[0]
  else if (m.quoted) who = m.quoted.sender
  else return m.reply(`Etiqueta a alguien o responde a su mensaje\n\nEjemplo: *.${command} @usuario*`)

  // Todas las formas de identificarlo: número y LID
  let ids = identidades(conn, who, participants)
  let jidNumero = ids.find(j => j.endsWith('@s.whatsapp.net')) || ids[0]
  let numero = jidNumero.split('@')[0].replace(/[^0-9]/g, '')

  let owners = (global.owner || []).map(o => String(Array.isArray(o) ? o[0] : o).replace(/[^0-9]/g, ''))
  if (owners.includes(numero)) return m.reply('🚫 No puedes mutear al owner')
  if (ids.includes(conn.decodeJid(conn.user.id))) return m.reply('🚫 No me puedes mutear a mí')

  if (/^(mute|mutear)$/i.test(command)) {
    if (chat.mutedUsers.some(u => ids.includes(u))) return m.reply('Ese usuario ya está muteado')
    chat.mutedUsers.push(...ids)
    await m.reply(`🔇 @${numero} muteado. Sus mensajes se van a borrar.`, null, { mentions: [jidNumero] })
  } else {
    if (!chat.mutedUsers.some(u => ids.includes(u))) return m.reply('Ese usuario no está muteado')
    chat.mutedUsers = chat.mutedUsers.filter(u => !ids.includes(u))
    await m.reply(`🔊 @${numero} desmuteado. Ya puede hablar.`, null, { mentions: [jidNumero] })
  }
}

handler.before = async (m, { conn, participants, isOwner }) => {
  if (!m.isGroup || m.fromMe || isOwner) return
  let chat = global.db.data.chats[m.chat]
  if (!chat?.mutedUsers?.length) return

  let ids = identidades(conn, m.sender, participants)
  if (chat.mutedUsers.some(u => ids.includes(u))) {
    try { await conn.sendMessage(m.chat, { delete: m.key }) } catch {}
    return true
  }
}

// Devuelve [numero@s.whatsapp.net, lid@lid] de esa persona
function identidades(conn, jid, participants) {
  jid = conn.decodeJid(jid || '')
  let ids = [jid]
  let p = (participants || []).find(x =>
    conn.decodeJid(x.id || '') === jid || conn.decodeJid(x.lid || '') === jid
  )
  if (p) {
    if (p.id) ids.push(conn.decodeJid(p.id))
    if (p.lid) ids.push(conn.decodeJid(p.lid))
  }
  return [...new Set(ids)]
}

handler.help = ['mute', 'unmute', 'mutados']
handler.tags = ['group']
handler.command = /^(mute|mutear|unmute|desmutear|unmuteall|desmutear-todos|mutados)$/i
handler.group = true
// SIN handler.admin, ese es el bugueado

export default handler