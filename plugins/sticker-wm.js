import fs from 'fs'
import { generateWAMessageFromContent, prepareWAMessageMedia } from 'baileys'

function setExif(buffer, packname, author) {
  try {
    if (buffer.toString('ascii', 0, 4) !== 'RIFF' || buffer.toString('ascii', 8, 12) !== 'WEBP') return buffer

    const xmp =
`<?xpacket begin="\ufeff" id="W5M0MpCehiHzreSzNTczkc9d"?>
<x:xmpmeta xmlns:x="adobe:ns:meta/" x:xmptk="Adobe XMP Core 5.1.0-jc003">
<rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#">
<rdf:Description rdf:about=""
  xmlns:dc="http://purl.org/dc/elements/1.1/"
  xmlns:xmp="http://ns.adobe.com/xap/1.0/"
  xmlns:xmpMM="http://ns.adobe.com/xap/1.0/mm/"
  sticker-pack-id="${Date.now()}"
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
    const tiffHeader = Buffer.alloc(8)
    tiffHeader.write('II', 0)
    tiffHeader.writeUInt16LE(42, 2)
    tiffHeader.writeUInt32LE(8, 4)
    const ifdCount = Buffer.alloc(2)
    ifdCount.writeUInt16LE(1, 0)
    const entry = Buffer.alloc(12)
    entry.writeUInt16LE(0x02BC, 0)
    entry.writeUInt16LE(7, 2)
    entry.writeUInt32LE(xmpBuf.length, 4)
    entry.writeUInt32LE(26, 8)
    const tiff = Buffer.concat([tiffHeader, ifdCount, entry, Buffer.alloc(4), xmpBuf])
    const exifPayload = Buffer.concat([Buffer.from('Exif\0\0', 'ascii'), tiff])

    const chunkHeader = Buffer.alloc(8)
    chunkHeader.write('EXIF', 0)
    chunkHeader.writeUInt32LE(exifPayload.length, 4)
    let exifChunk = Buffer.concat([chunkHeader, exifPayload])
    if (exifChunk.length % 2 === 1) exifChunk = Buffer.concat([exifChunk, Buffer.from([0])])

    let pos = 12
    const chunks = []
    let found = false
    while (pos + 8 <= buffer.length) {
      const tag = buffer.toString('ascii', pos, pos + 4)
      const size = buffer.readUInt32LE(pos + 4)
      const paddedEnd = pos + 8 + size + (size % 2)
      if (pos + 8 + size > buffer.length) break
      if (tag === 'EXIF' && !found) {
        found = true
        chunks.push(exifChunk)
      } else {
        chunks.push(buffer.subarray(pos, paddedEnd))
      }
      pos = paddedEnd
    }
    if (!found) chunks.unshift(exifChunk)

    const body = Buffer.concat(chunks)
    const riff = Buffer.alloc(12)
    riff.write('RIFF', 0)
    riff.writeUInt32LE(body.length + 4, 4)
    riff.write('WEBP', 8)
    return Buffer.concat([riff, body])
  } catch {
    return buffer
  }
}

const handler = async (m, { conn, text }) => {
  const idioma = global.db.data.users[m.sender]?.language || global.defaultLenguaje
  const _translate = JSON.parse(fs.readFileSync(`./src/languages/${idioma}.json`))
  const tradutor = _translate.plugins.sticker_wm

  if (!m.quoted) throw tradutor.texto1

  let q
  try { q = await m.getQuotedObj() } catch { q = null }
  if (!q) q = m.quoted

  let msg = q.message || {}
  let tipo = Object.keys(msg)[0]

  // Sacar el stickerMessage real, venga normal o con audio
  let stickerMsg = null
  let esConAudio = false

  if (tipo === 'audioStickerMessage') {
    stickerMsg = msg.audioStickerMessage?.message?.stickerMessage
    esConAudio = true
  } else if (tipo === 'stickerMessage') {
    stickerMsg = msg.stickerMessage
    esConAudio = !!stickerMsg?.audioMessage
  } else if (m.quoted.mtype === 'stickerMessage') {
    stickerMsg = m.quoted.msg || {}
    esConAudio = !!stickerMsg?.audioMessage
  } else {
    throw tradutor.texto2
  }

  const img = await m.quoted.download().catch(() => null)
  if (!img || !Buffer.isBuffer(img) || !img.length) throw tradutor.texto3

  let nombre = m.pushName || await conn.getName(m.sender).catch(() => null) || m.sender.split('@')[0]

  let packname, author
  if (text && text.includes('|')) {
    let p = text.split('|')
    packname = p[0].trim() || nombre
    author = p.slice(1).join('|').trim() || nombre
  } else if (text) {
    packname = text.trim()
    author = nombre
  } else {
    packname = nombre
    author = nombre
  }

  const stiker = setExif(img, packname, author)

  if (!esConAudio) {
    // Sticker normal
    await conn.sendMessage(m.chat, { sticker: stiker }, { quoted: m })
    return
  }

  // Sticker CON audio: subir el renombrado y pegarle el audio original
  try {
    let media = await prepareWAMessageMedia(
      { sticker: stiker },
      { upload: conn.waUploadToServer }
    )

    let nuevoSticker = media.stickerMessage
    nuevoSticker.audioMessage = stickerMsg.audioMessage // audio original intacto
    nuevoSticker.isAnimated = stickerMsg.isAnimated
    nuevoSticker.isAvatar = stickerMsg.isAvatar || false
    nuevoSticker.isAiSticker = stickerMsg.isAiSticker || false
    nuevoSticker.isLottie = stickerMsg.isLottie || false
    if (stickerMsg.height) nuevoSticker.height = stickerMsg.height
    if (stickerMsg.width) nuevoSticker.width = stickerMsg.width

    let contenido = {
      audioStickerMessage: {
        message: { stickerMessage: nuevoSticker }
      }
    }

    let relay = generateWAMessageFromContent(m.chat, contenido, {
      userJid: conn.user.id,
      quoted: m
    })
    await conn.relayMessage(m.chat, relay.message, { messageId: relay.key.id })

  } catch (e) {
    console.log('Error audioSticker:', e)
    m.reply('Error al renombrar con audio: ' + e.message)
  }
}

handler.help = ['wm']
handler.tags = ['sticker']
handler.command = /^(take|robar|wm)$/i
export default handler