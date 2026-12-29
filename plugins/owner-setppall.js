import fs from 'fs'
import path from 'path'

const RUTA_FOTO = './media/foto-bot.jpg'
// Nombres que suelen usar los menús para la imagen
const VARIABLES = ['fotoBot','imagen','imagen1','imagen2','imagen3','imagen4','imagen5','imagen6','img','img1','img2','thumbnail','banner','menuImg','pp','foto']

let handler = async (m, { conn, isOwner }) => {
  if (!isOwner) return

  let q = m.quoted ? m.quoted : m
  let mime = (q.msg || q).mimetype || ''
  if (!/image/.test(mime)) return m.reply('Responde a una imagen con *.setppall*')

  await conn.sendMessage(m.chat, { react: { text: '🕒', key: m.key } })

  let img
  try { img = await q.download() } catch {}
  if (!img) return m.reply('No pude descargar la imagen, mándala otra vez')

  // 1. Guardar la foto
  fs.mkdirSync('./media', { recursive: true })
  fs.writeFileSync(RUTA_FOTO, img)

  // 2. Ponerla en las variables que usan los menús, sin reiniciar
  for (let v of VARIABLES) global[v] = img

  // 3. Que siga igual al reiniciar: apuntar esas variables en config.js a la foto guardada
  let configEditado = false
  try {
    let config = fs.readFileSync('./config.js', 'utf8')
    let nuevo = config.replace(
      new RegExp(`global\\.(${VARIABLES.join('|')})\\s*=\\s*(['"\`])[^'"\`]*\\2`, 'g'),
      (todo, nombre) => `global.${nombre} = fs.readFileSync('${RUTA_FOTO}')`
    )
    // Si config no trae esas variables, agregarlas al final
    if (!nuevo.includes('foto-bot.jpg')) {
      nuevo += `\n// Foto puesta con .setppall\ntry { let _foto = fs.readFileSync('${RUTA_FOTO}'); ${VARIABLES.map(v => `global.${v} = _foto`).join('; ')} } catch {}\n`
    }
    if (nuevo !== config) { fs.writeFileSync('./config.js', nuevo); configEditado = true }
  } catch (e) { console.log('Error config setppall:', e.message) }

  // 4. Menús con la foto pegada directo en el código (url: 'https://...jpg')
  let menusEditados = 0
  try {
    for (let archivo of fs.readdirSync('./plugins')) {
      if (!/menu/i.test(archivo) || !archivo.endsWith('.js')) continue
      let ruta = path.join('./plugins', archivo)
      let codigo = fs.readFileSync(ruta, 'utf8')
      let nuevo = codigo.replace(
        /(url\s*:\s*)(['"`])https?:\/\/[^'"`]+\.(?:jpg|jpeg|png|webp)[^'"`]*\2/gi,
        `$1'${RUTA_FOTO}'`
      )
      if (nuevo !== codigo) { fs.writeFileSync(ruta, nuevo); menusEditados++ }
    }
  } catch (e) { console.log('Error menus setppall:', e.message) }

  // 5. Foto de perfil del bot y sub-bots
  let bots = [conn, ...(global.conns || [])]
  let vistos = new Set()
  bots = bots.filter(b => {
    let id = b?.user?.id
    if (!id || vistos.has(id)) return false
    vistos.add(id)
    return true
  })

  let ok = 0, fail = 0
  for (let bot of bots) {
    try {
      await bot.updateProfilePicture(bot.decodeJid(bot.user.id), img)
      ok++
    } catch (e) {
      console.log('Error setppall:', bot.user.id, e.message)
      fail++
    }
    await new Promise(r => setTimeout(r, 1500))
  }

  await conn.sendMessage(m.chat, { react: { text: '✅', key: m.key } })
  m.reply(
    `📸 *Foto cambiada en todo*\n\n` +
    `• Perfil: ${ok} bot(s)${fail ? `, falló en ${fail}` : ''}\n` +
    `• Menús: imagen global actualizada${menusEditados ? ` y ${menusEditados} archivo(s) de menú editado(s)` : ''}\n` +
    `• Guardada en: ${RUTA_FOTO}` +
    (menusEditados ? `\n\n⚠️ Reinicia el bot para que los menús editados agarren la foto nueva` : '')
  )
}

handler.help = ['setppall']
handler.tags = ['owner']
handler.command = /^(setppall|setfoto|ppall|cambiarfoto)$/i

export default handler