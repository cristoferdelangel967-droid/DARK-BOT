import fs from 'fs';
import path from 'path';

let handler = async (m, { conn, isOwner, isROwner }) => {
  if (!isOwner && !isROwner) return m.reply('❌ No te reconoce como owner')

  let inicio = Date.now()
  let ramAntes = process.memoryUsage().rss / 1024 / 1024
  let borrados = 0, liberado = 0

  // 1. Borrar temporales viejos (más de 1 hora)
  for (let carpeta of ['./tmp', './temp']) {
    if (!fs.existsSync(carpeta)) continue
    for (let archivo of fs.readdirSync(carpeta)) {
      let ruta = path.join(carpeta, archivo)
      try {
        let stat = fs.statSync(ruta)
        if (stat.isFile() && Date.now() - stat.mtimeMs > 60 * 60 * 1000) {
          liberado += stat.size
          fs.unlinkSync(ruta)
          borrados++
        }
      } catch {}
    }
  }

  // 2. Limpiar cachés que guardamos en memoria
  global.listaGrupos = null
  if (global.gruposCache) global.gruposCache = {}

  // 3. Quitar chats viejos de la memoria de Baileys (no borra nada de WhatsApp)
  let chatsLimpiados = 0
  if (conn.chats) {
    for (let jid of Object.keys(conn.chats)) {
      let chat = conn.chats[jid]
      if (!jid.endsWith('@g.us') && chat?.messages && Object.keys(chat.messages).length > 50) {
        chat.messages = {}
        chatsLimpiados++
      }
    }
  }

  // 4. Forzar limpieza de memoria si Node lo permite
  if (global.gc) global.gc()

  let ramDespues = process.memoryUsage().rss / 1024 / 1024
  let ping = Date.now() - (m.messageTimestamp * 1000 || inicio)

  return m.reply(`⚡ *Bot optimizado*

🗑️ Temporales borrados: ${borrados} (${(liberado / 1024 / 1024).toFixed(2)} MB)
💬 Chats limpiados: ${chatsLimpiados}
🧠 RAM: ${ramAntes.toFixed(0)} MB → ${ramDespues.toFixed(0)} MB
📶 Ping: ${ping} ms
⏱️ Tardó: ${Date.now() - inicio} ms`)
}

handler.help = ['optimizar']
handler.tags = ['owner']
handler.command = /^(optimizar|optimize|limpiarbot)$/i

export default handler