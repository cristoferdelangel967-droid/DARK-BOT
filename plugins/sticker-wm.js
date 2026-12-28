import fs from 'fs'

// Mete el nombre al webp SIN reconvertirlo, así no pierde audio ni animación
function setExif(buffer, packname, author) {
  try {
    if (buffer.toString('ascii', 0, 4) !== 'RIFF' || buffer.toString('ascii', 8, 12) !== 'WEBP') {
      return buffer // no es webp, devolver igual
    }

    const id = Date.now().toString()

    const xmp =
`<?xpacket begin="\ufeff" id="W5M0MpCehiHzreSzNTczkc9d"?>
<x:xmpmeta xmlns:x="adobe:ns:meta/" x:xmptk="Adobe XMP Core 5.1.0-jc003">
<rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#">
<rdf:Description rdf:about=""
  xmlns:dc="http://purl.org/dc/elements/1.1/"
  xmlns:xmp="http://ns.adobe.com/xap/1.0/"
  xmlns:xmpMM="http://ns.adobe.com/xap/1.0/mm/"
  sticker-pack-id="${id}"
  sticker-pack-name="${packname}"
  sticker-pack-publisher="${author}"
  sticker-pack-publisher-email=""
  sticker-pack-publisher-website=""
  android-app-store-link=""
  ios-app-store-link=""/>
</rdf:RDF>
</x:xmpmeta>
<?xpacket end="w"?>`

    const xmpBuf = Buffer.from(xmp, 'utf8')

    // Armar TIFF con el XMP adentro
    const tiffHeader = Buffer.alloc(8)
    tiffHeader.write('II', 0) // little endian
    tiffHeader.writeUInt16LE(42, 2)
    tiffHeader.writeUInt32LE(8, 4)

    const ifdCount = Buffer.alloc(2)
    ifdCount.writeUInt16LE(1, 0)

    const entry = Buffer.alloc(12)
    entry.writeUInt16LE(0x02BC, 0) // XMLPacket
    entry.writeUInt16LE(7, 2)      // UNDEFINED
    entry.writeUInt32LE(xmpBuf.length, 4)
    entry.writeUInt32LE(26, 8)     // offset del dato: 8+2+12+4

    const nextIfd = Buffer.alloc(4) // 0

    const tiff = Buffer.concat([tiffHeader, ifdCount, entry, nextIfd, xmpBuf])
    const exifPayload = Buffer.concat([Buffer.from('Exif\0\0', 'ascii'), tiff])

    // Armar chunk EXIF
    const chunkHeader = Buffer.alloc(8)
    chunkHeader.write('EXIF', 0)
    chunkHeader.writeUInt32LE(exifPayload.length, 4)
    let exifChunk = Buffer.concat([chunkHeader, exifPayload])
    if (exifChunk.length % 2 === 1) exifChunk = Buffer.concat([exifChunk, Buffer.from([0])])

    // Recorrer chunks del webp original
    let pos = 12
    const chunks = []
    let foundExif = false

    while (pos + 8 <= buffer.length) {
      const tag = buffer.toString('ascii', pos, pos + 4)
      const size = buffer.readUInt32LE(pos + 4)
      const dataStart = pos + 8
      const dataEnd = dataStart + size
      const paddedEnd = dataEnd + (size % 2)

      if (dataEnd > buffer.length) break

      if (tag === 'EXIF' && !foundExif) {
        foundExif = true
        chunks.push(exifChunk) // reemplazar el viejo por el nuevo
      } else {
        chunks.push(buffer.subarray(pos, paddedEnd))
      }
      pos = paddedEnd
    }

    if (!foundExif) {
      chunks.unshift(exifChunk) // si no tenía, ponerlo primero
    }

    const body = Buffer.concat(chunks)
    const riff = Buffer.alloc(12)
    riff.write('RIFF', 0)
    riff.writeUInt32LE(body.length + 4, 4) // tamaño = 4 (WEBP) + chunks
    riff.write('WEBP', 8)

    return Buffer.concat([riff, body])
  } catch (e) {
    console.log('Error setExif:', e.message)
    return buffer
  }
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

  let nombre = m.pushName || await conn.getName(m.sender).catch(() => null) || m.sender.split('@')[0]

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

  // Solo edita el EXIF, no toca el sticker
  const stiker = setExif(img, packname, author)

  // Mandar directo, sin reconversión
  await conn.sendMessage(m.chat, { sticker: stiker }, { quoted: m })
}

handler.help = ['wm']
handler.tags = ['sticker']
handler.command = /^(take|robar|wm)$/i
export default handler