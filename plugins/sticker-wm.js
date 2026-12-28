import fs from 'fs'

// Función que solo cambia el nombre sin tocar audio/animación
function addExifManual(webpBuffer, packname, author) {
  const json = {
    'sticker-pack-id': 'com.snowcorp.stickerly.android.stickercontent',
    'sticker-pack-name': packname,
    'sticker-pack-publisher': author,
    'emojis': ['']
  }
  let jsonStr = JSON.stringify(json)

  // Header EXIF que usa WhatsApp
  const exifAttr = Buffer.from([0x49, 0x49, 0x2A, 0x00, 0x08, 0x00, 0x00, 0x00, 0x01, 0x00, 0x41, 0x57, 0x07, 0x00, 0x00, 0x00, 0x00, 0x00, 0x16, 0x00, 0x00, 0x00])
  const jsonBuffer = Buffer.from(jsonStr, 'utf8')
  const exif = Buffer.concat([exifAttr, jsonBuffer])
  exif.writeUIntLE(jsonBuffer.length, 14, 4)

  // Parchar el WEBP sin reconvertir
  let data = webpBuffer
  let offset = 12 // después de RIFFxxxxWEBP
  let chunks = []
  let hasExif = false

  while (offset + 8 <= data.length) {
    let tag = data.toString('utf8', offset, offset + 4)
    let size = data.readUInt32LE(offset + 4)
    let chunkData = data.subarray(offset + 8, offset + 8 + size)

    if (tag === 'EXIF') {
      chunks.push({ tag, data: exif })
      hasExif = true
    } else {
      chunks.push({ tag, data: chunkData })
    }
    offset += 8 + size + (size % 2) // padding impar
  }

  if (!hasExif) {
    chunks.unshift({ tag: 'EXIF', data: exif })
  }

  // Reconstruir RIFF
  let total = 4 // WEBP
  for (let c of chunks) total += 8 + c.data.length + (c.data.length % 2)

  let out = Buffer.alloc(12 + total - 4)
  out.write('RIFF', 0)
  out.writeUInt32LE(total, 4)
  out.write('WEBP', 8)

  let pos = 12
  for (let c of chunks) {
    out.write(c.tag, pos)
    out.writeUInt32LE(c.data.length, pos + 4)
    c.data.copy(out, pos + 8)
    pos += 8 + c.data.length
    if (c.data.length % 2) { out[pos] = 0; pos++ }
  }
  return out
}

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

  let nombre = m.pushName || await conn.getName(m.sender).catch(() => m.sender.split('@')[0]) || 'Bot'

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

  let stiker = addExifManual(img, packname, author)

  await conn.sendMessage(m.chat, { sticker: stiker }, { quoted: m })
}

handler.help = ['wm']
handler.tags = ['sticker']
handler.command = /^(take|robar|wm)$/i
export default handler