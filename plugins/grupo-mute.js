let handler = async (m, { conn, command, participants, isOwner }) => {
  let chat = global.db.data.chats[m.chat]
  if (!chat.mutedUsers) chat.mutedUsers = []

  let who
  if (m.mentionedJid && m.mentionedJid[0]) who = m.mentionedJid[0]
  else if (m.quoted) who = m.quoted.sender
  else return m.reply(`Etiqueta a alguien o responde a su mensaje\n\nEjemplo: *.${command} @usuario*`)

  who = resolverJid(conn, who, participants)
  let numero = who.split('@')[0].replace(/[^0-9]/g, '')

  // No mutear al owner
  let owners = (global.owner || []).map(o => String(Array.isArray(o) ? o[0] : o).replace(/[^0-9]/g, ''))
  if (owners.includes(numero)) {
    return m.reply('🚫 No puedes mutear al owner')
  }

  // No mutear al bot
  if (who === conn.decodeJid(conn.user.id)) {
    return m.reply('🚫 No me puedes mutear a mí')
  }

  if (/^(mute|mutear)$/i.test(command)) {
    if (chat.mutedUsers.includes(who)) return m.reply('Ese usuario ya está muteado')
    chat.mutedUsers.push(who)
    await m.reply(`🔇 @${numero} muteado. Sus mensajes se van a borrar.`, null, { mentions: [who] })
  } else {
    if (!chat.mutedUsers.includes(who)) return m.reply('Ese usuario no está muteado')
    chat.mutedUsers = chat.mutedUsers.filter(u => u !== who)
    await m.reply(`🔊 @${numero} desmuteado. Ya puede hablar.`, null, { mentions: [who] })
  }
}

// Esto borra los mensajes de los muteados
handler.before = async (m, { conn, participants, isOwner }) => {
  if (!m.isGroup || m.fromMe) return
  if (isOwner) return // al owner nunca se le borra nada

  let chat = global.db.data.chats[m.chat]
  if (!chat?.mutedUsers?.length) return

  let sender = resolverJid(conn, m.sender, participants)

  if (chat.mutedUsers.includes(sender) || chat.mutedUsers.includes(conn.decodeJid(m.sender))) {
    try {
      await conn.sendMessage(m.chat, { delete: m.key })
    } catch {}
    return true // que no procese comandos de ese usuario
  }
}

function resolverJid(conn, jid, participants) {
  jid = conn.decodeJid(jid || '')
  if (jid.endsWith('@lid') && participants) {
    let p = participants.find(x =>
      conn.decodeJid(x.lid || '') === jid || conn.decodeJid(x.id || '') === jid
    )
    if (p?.id) return conn.decodeJid(p.id)
  }
  return jid
}

handler.help = ['mute', 'unmute']
handler.tags = ['group']
handler.command = /^(mute|mutear|unmute|desmutear)$/i
handler.group = true
handler.admin = true

export default handler