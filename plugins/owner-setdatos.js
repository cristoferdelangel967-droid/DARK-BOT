import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'

const MI_ARCHIVO = path.basename(fileURLToPath(import.meta.url))
const RUTA_DATOS = './media/datos-menu.json'

let handler = async (m, { text, command, isOwner }) => {
  if (!isOwner) return

  let datos = {}
  try { datos = JSON.parse(fs.readFileSync(RUTA_DATOS, 'utf8')) } catch {}

  if (/^verdatos$/i.test(command)) {
    return m.reply(
      `*DATOS DEL MENÚ*\n\n` +
      `📱 Número: ${datos.numero ? 'wa.me/' + datos.numero : 'el que trae el menú'}\n` +
      `💳 PayPal: ${datos.paypal ? 'paypal.me/' + datos.paypal : 'el que trae el menú'}`
    )
  }

  let esNumero = /^setnumero$/i.test(command)
  let valor

  if (esNumero) {
    valor = (text || '').replace(/[^0-9]/g, '')
    if (valor.length === 10) valor = '52' + valor
    if (valor.length < 10 || valor.length > 15) {
      return m.reply('Pon el número con lada\n\nEjemplo: *.setnumero 521234567890*')
    }
  } else {
    // Acepta el link completo o nomás el usuario
    valor = (text || '').trim().replace(/^https?:\/\//i, '').replace(/^paypal\.me\//i, '').split(/[\s/]/)[0]
    if (!valor) return m.reply('Pon tu usuario o link de PayPal\n\nEjemplo: *.setpaypal MiUsuario*\no *.setpaypal paypal.me/MiUsuario*')
  }

  // Buscar y reemplazar en los plugins y en config.js
  let archivos = []
  try {
    archivos = fs.readdirSync('./plugins')
      .filter(a => a.endsWith('.js') && a !== MI_ARCHIVO)
      .map(a => path.join('./plugins', a))
  } catch {}
  if (fs.existsSync('./config.js')) archivos.push('./config.js')

  let editados = 0
  for (let ruta of archivos) {
    try {
      let codigo = fs.readFileSync(ruta, 'utf8')
      let nuevo = esNumero
        ? codigo.replace(/wa\.me\/\d{7,15}/g, 'wa.me/' + valor)
        : codigo.replace(/paypal\.me\/[A-Za-z0-9._-]+/g, 'paypal.me/' + valor)
      if (nuevo !== codigo) {
        fs.writeFileSync(ruta, nuevo)
        editados++
      }
    } catch (e) { console.log('Error setdatos:', ruta, e.message) }
  }

  if (esNumero) { datos.numero = valor; global.numeroMenu = valor }
  else { datos.paypal = valor; global.paypalMenu = valor }
  fs.mkdirSync('./media', { recursive: true })
  fs.writeFileSync(RUTA_DATOS, JSON.stringify(datos, null, 2))

  if (!editados) {
    return m.reply(
      `⚠️ Guardé el dato, pero no encontré el ${esNumero ? 'wa.me/...' : 'paypal.me/...'} en ningún archivo.\n` +
      `Capaz tu menú lo trae de otra forma, pásame el archivo del menú y te lo adapto.`
    )
  }

  m.reply(
    `✅ ${esNumero ? 'Número' : 'PayPal'} cambiado a *${esNumero ? 'wa.me/' + valor : 'paypal.me/' + valor}*\n` +
    `Editado en ${editados} archivo(s). Manda *.menu* para verlo.`
  )
}

handler.help = ['setnumero', 'setpaypal', 'verdatos']
handler.tags = ['owner']
handler.command = /^(setnumero|setpaypal|verdatos)$/i

export default handler