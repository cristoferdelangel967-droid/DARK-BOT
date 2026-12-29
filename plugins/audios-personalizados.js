import fs from 'fs'

const INDICE = './media/audios/index.json'

let handler = m => m

handler.before = async (m, { conn }) => {
  if (m.fromMe || !m.text) return
  let texto = m.text.trim().toLowerCase()
  if (!texto || texto.startsWith('.')) return

  let audios
  try { audios = JSON.parse(fs.readFileSync(INDICE, 'utf8')) } catch { return }

  let ruta = audios[texto]
  if (!ruta || !fs.existsSync(ruta)) return

  let mime = ruta.endsWith('.ogg') ? 'audio/ogg; codecs=opus'
    : ruta.endsWith('.m4a') ? 'audio/mp4' : 'audio/mpeg'

  await conn.sendMessage(m.chat, {
    audio: fs.readFileSync(ruta),
    mimetype: mime,
    ptt: true
  }, { quoted: m })
  return true
}

export default handler