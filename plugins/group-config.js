let handler = async (m, { conn, command }) => {
  if (!m.isGroup) return

  let texto = m.text.toLowerCase().trim()

  if (texto === 'abrir') {
    await conn.groupSettingUpdate(m.chat, 'not_announcement')
    await m.reply('✅ Grupo abierto, todos pueden escribir')
  }

  if (texto === 'cerrar') {
    await conn.groupSettingUpdate(m.chat, 'announcement')
    await m.reply('🔒 Grupo cerrado, solo admins pueden escribir')
  }
}

// Esto hace que jale sin punto, solo escribiendo abrir / cerrar
handler.customPrefix = /^(abrir|cerrar)$/i
handler.command = new RegExp

handler.group = true
handler.botAdmin = true
handler.admin = true

export default handler