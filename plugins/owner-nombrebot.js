let handler = async (m, { conn, text }) => {
  let settings = asegurarSettings(conn)

  if (!text) return m.reply(`Pon el nombre nuevo\n\nEjemplo:\n*.nombrebot HRZ BOT*\n\nSi hay otros nombres viejos:\n*.nombrebot HRZ BOT | Mystic Bot, The Mystic-Bot-MD*`)
  if (/^ver$/i.test(text.trim())) {
    return m.reply(`Nombre actual: *${settings.nombreBot || 'Sin cambiar'}*\nReemplaza a: ${settings.nombresViejos?.join(', ') || 'ninguno'}`)
  }

  let [nuevo, viejos] = text.split('|').map(s => s.trim())
  if (!nuevo) return m.reply('Pon el nombre nuevo')

  // Guardar los nombres que tenía antes para reemplazarlos
  let anteriores = [
    settings.nombreBot,
    global.botname, global.nombrebot, global.packname,
    global.author, global.wm, global.titulowm
  ].filter(Boolean)

  let listaViejos = [...anteriores, ...(viejos ? viejos.split(',').map(s => s.trim()) : [])]
  // Quitar repetidos y el nombre nuevo
  settings.nombresViejos = [...new Set(listaViejos)].filter(n => n && n.toLowerCase() !== nuevo.toLowerCase())
  settings.nombreBot = nuevo

  aplicarNombre(conn, settings)
  m.reply(`✅ Ahora el bot se llama *${nuevo}* en todos los comandos\n\nReemplaza a: ${settings.nombresViejos.join(', ') || 'ninguno'}`)
}

// Esto se ejecuta en cada mensaje para que siempre esté aplicado
handler.before = async (m, { conn }) => {
  let settings = asegurarSettings(conn)
  if (settings.nombreBot) aplicarNombre(conn, settings)
}

function asegurarSettings(conn) {
  let jid = conn.decodeJid(conn.user.id)
  if (!global.db.data.settings) global.db.data.settings = {}
  if (!global.db.data.settings[jid]) global.db.data.settings[jid] = {}
  return global.db.data.settings[jid]
}

function aplicarNombre(conn, settings) {
  let nuevo = settings.nombreBot
  // Cambiar todas las variables globales de nombre
  global.botname = nuevo
  global.nombrebot = nuevo
  global.packname = nuevo
  global.author = nuevo
  global.wm = nuevo
  global.titulowm = nuevo
  global.nombreBot = nuevo

  // Reemplazar el nombre viejo en cualquier mensaje que salga
  if (conn._nombreBotPatched) return
  conn._nombreBotPatched = true
  let sendOriginal = conn.sendMessage.bind(conn)

  conn.sendMessage = async (jid, contenido, opciones) => {
    try {
      let s = asegurarSettings(conn)
      if (s.nombreBot && contenido && typeof contenido === 'object') {
        contenido = { ...contenido }
        for (let campo of ['text', 'caption', 'fileName']) {
          if (typeof contenido[campo] === 'string') {
            contenido[campo] = reemplazar(contenido[campo], s)
          }
        }
        // Botones / listas
        if (typeof contenido.footer === 'string') contenido.footer = reemplazar(contenido.footer, s)
        if (typeof contenido.title === 'string') contenido.title = reemplazar(contenido.title, s)
      }
    } catch {}
    return sendOriginal(jid, contenido, opciones)
  }
}

function reemplazar(texto, settings) {
  let resultado = texto
  for (let viejo of settings.nombresViejos || []) {
    if (!viejo) continue
    let regex = new RegExp(viejo.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi')
    resultado = resultado.replace(regex, settings.nombreBot)
  }
  return resultado
}

handler.help = ['nombrebot']
handler.tags = ['owner']
handler.command = /^(nombrebot|cambiarnombre|setnombre)$/i
handler.owner = true

export default handler