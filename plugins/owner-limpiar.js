import fs from 'fs'
import path from 'path'

let handler = async (m, { conn }) => {
  await conn.sendMessage(m.chat, { react: { text: '🕒', key: m.key } })

  const carpetas = ['./tmp', './temp', './cache', './.cache', './logs']
  let archivosBorrados = 0
  let bytesLiberados = 0
  let errores = 0

  const limpiarCarpeta = async (dir) => {
    if (!fs.existsSync(dir)) return
    let entradas = []
    try { entradas = await fs.promises.readdir(dir) } catch { return }

    for (let nombre of entradas) {
      let ruta = path.join(dir, nombre)
      try {
        let stat = await fs.promises.stat(ruta)
        if (stat.isDirectory()) {
          await limpiarCarpeta(ruta)
          await fs.promises.rmdir(ruta).catch(() => {})
        } else {
          bytesLiberados += stat.size
          await fs.promises.unlink(ruta)
          archivosBorrados++
        }
      } catch {
        errores++
      }
    }
  }

  for (let carpeta of carpetas) {
    await limpiarCarpeta(carpeta)
  }

  // Borrar logs sueltos en la raíz
  try {
    let raiz = await fs.promises.readdir('./')
    for (let nombre of raiz) {
      if (nombre.endsWith('.log')) {
        let stat = await fs.promises.stat(nombre).catch(() => null)
        if (stat) bytesLiberados += stat.size
        await fs.promises.unlink(nombre).catch(() => errores++)
        archivosBorrados++
      }
    }
  } catch {}

  let mb = (bytesLiberados / 1024 / 1024).toFixed(2)

  await conn.sendMessage(m.chat, { react: { text: '✅', key: m.key } })
  m.reply(`🧹 *Limpieza terminada*\n\n📁 Archivos borrados: ${archivosBorrados}\n💾 Espacio liberado: ${mb} MB\n⚠️ No se pudieron borrar: ${errores}\n\nNo se tocó la sesión ni la base de datos.`)
}

handler.help = ['limpiar']
handler.tags = ['owner']
handler.command = /^(limpiar|cleartmp|clearcache)$/i
handler.owner = true

export default handler