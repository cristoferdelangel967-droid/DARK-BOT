import { addExif } from '../src/libraries/sticker.js'
import fs from 'fs'

const handler = async (m, { conn, text }) => {
  const idioma = global.db.data.users[m.sender]?.language || global.defaultLenguaje
  const _translate = JSON.parse(fs.readFileSync(`./src/languages/${idioma}.json`))
  const tradutor = _translate.plugins.sticker_wm

  if (!m.quoted) throw tradutor.texto1

  let q = m.quoted
  let isSticker = q.mtype === 'stickerMessage' || q.mimetype === 'image/webp'
  if (!isSticker) throw tradutor.texto2
  if (!q.download) throw tradutor.texto3

  const img = await q.download()
  if (!img || !Buffer.isBuffer(img) || img.length === 0) throw tradutor.texto3

  // Nombre automático de WhatsApp de quien lo roba
  let nombre = m.pushName || await conn.getName(m.sender).catch(() => null) || m.sender.split('@')[0]

  // Si pone texto lo usa, si no, usa su nombre
  let packname, author
  if (text && text.includes('|')) {
    let partes = text.split('|')
    packname = partes[0].trim() || nombre
    author = partes.slice(1).join('|').trim() || nombre
  } else if (text) {
    packname = text.trim()
    author = nombre
  } else {
    packname = nombre
    author = nombre
  }

  let stiker
  try {
    // addExif solo cambia el nombre, no reconvierte el sticker
    // así no se pierde audio ni animación
    stiker = await addExif(img, packname, author, [''], {
      packId: null,
      androidAppStoreLink: null,
      iosAppStoreLink: null,
      isAiSticker: false,
      isFirstPartySticker: false,
      accessibilityText: null,
      templateId: null,
      isAvatarSticker: false,
      stickerMakerSourceType: null
    })
  } catch (e) {
    console.log('Error en addExif:', e.message)
    stiker = img
  }

  // Mandarlo DIRECTO, sin sendFile ni asSticker
  // eso era lo que quitaba el audio
  await conn.sendMessage(m.chat, { sticker: stiker }, { quoted: m })
}

handler.help = ['wm']
handler.tags = ['sticker']
handler.command = /^(take|robar|wm)$/i
export default handler