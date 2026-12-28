let handler = async (m, { conn, text }) => {
  await conn.sendMessage(m.chat, { react: { text: '🕒', key: m.key } })

  let who

  if (m.mentionedJid && m.mentionedJid[0]) {
    who = m.mentionedJid[0]
  } else if (m.quoted) {
    who = m.quoted.sender
  } else if (text) {
    let numero = text.replace(/[^0-9]/g, '')
    if (!numero) return m.reply('Escribe un número válido o etiqueta a alguien')
    who = numero + '@s.whatsapp.net'
  } else {
    who = m.sender
  }

  who = conn.decodeJid(who)

  try {
    let url = await conn.profilePictureUrl(who, 'image')

    await conn.sendMessage(m.chat, {
      image: { url },
      caption: `📸 Foto de perfil de @${who.split('@')[0]}`,
      mentions: [who]
    }, { quoted: m })

    await conn.sendMessage(m.chat, { react: { text: '✅', key: m.key } })

  } catch (e) {
    await conn.sendMessage(m.chat, { react: { text: '❌', key: m.key } })
    m.reply('No pude sacar la foto. Puede que no tenga foto o la tenga privada solo para contactos.')
  }
}

handler.help = ['baner']
handler.tags = ['tools']
handler.command = /^baner$/i

export default handler