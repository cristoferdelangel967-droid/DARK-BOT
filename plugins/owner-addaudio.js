import fs from 'fs'
import path from 'path'

const CARPETA = './media/audios'
const INDICE = './media/audios/index.json'

export function leerAudios() {
  try { return JSON.parse(fs.readFileSync(INDICE, 'utf8')) } catch { return {} }
}
function guardarAudios(audios) {
  fs.mkdirSync(CARPETA, { recursive: true })
  fs.writeFileSync(INDICE, JSON.stringify(audios, null, 2))
}

let handler = async (m, { text, command, isOwner }) => {
  let audios = leerAudios()
  let nombre = (text || '').trim().toLowerCase()

  if (/^(listaudios|audios)$/i.test(command)) {
    let lista = Object.keys(audios)
    if (!lista.length) return m.reply('No hay audios agregados todavía\n\nAgrega uno respondiendo a un audio con *.addaudio nombre*')
    return m.reply('🎵 *AUDIOS*\n\n' + lista.map(n => `• ${n}`).join('\n') + '\n\nEscribe el nombre y el bot manda el audio')
  }

  if (!isOwner) return

  if (/^(delaudio|borraraudio)$/i.test(command)) {
    if (!nombre || !audios[nombre]) return m.reply('Ese audio no existe. Ve la lista con *.listaudios*')
    try { fs.unlinkSync(audios[nombre]) } catch {}
    delete audios[nombre]
    guardarAudios(audios)
    return m.reply(`🗑️ Audio *${nombre}* borrado`)
  }

  // addaudio
  if (!nombre) return m.reply('Responde a un audio y ponle nombre\n\nEjemplo: *.addaudio buenos dias*')

  let q = m.quoted ? m.quoted : m
  let mime = (q.msg || q).mimetype || ''
  if (!/audio/.test(mime)) return m.reply('Tienes que responder a un audio o nota de voz')

  let audio
  try { audio = await q.download() } catch {}
  if (!audio) return m.reply('No pude descargar el audio, mándalo otra vez')

  let ext = mime.includes('ogg') ? 'ogg' : mime.includes('mp4') ? 'm4a' : 'mp3'
  fs.mkdirSync(CARPETA, { recursive: true })
  let ruta = path.join(CARPETA, nombre.replace(/[^a-z0-9áéíóúñ ]/gi, '').trim().replace(/\s+/g, '-') + '.' + ext)
  fs.writeFileSync(ruta, audio)

  audios[nombre] = ruta
  guardarAudios(audios)
  m.reply(`✅ Audio guardado como *${nombre}*\n\nAhora quien escriba "${nombre}" en el grupo, el bot le manda el audio`)
}

handler.help = ['addaudio', 'delaudio', 'listaudios']
handler.tags = ['owner']
handler.command = /^(addaudio|delaudio|borraraudio|listaudios|audios)$/i

export default handler