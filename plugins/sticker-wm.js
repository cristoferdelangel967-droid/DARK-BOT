import fs from 'fs'
import { generateWAMessageFromContent, prepareWAMessageMedia } from 'baileys'
import { addExif } from '../src/libraries/sticker.js'

const handler = async (m, { conn, text, isOwner, participants }) => {
  const idioma = global.db.data.users[m.sender]?.language || global.defaultLenguaje
  const _translate = JSON.parse(fs.readFileSync(`./src/languages/${idioma}.json`))
  const tradutor = _translate.plugins.sticker_wm

  if (!m.quoted) throw tradutor.texto1

  let q
  try { q = await m.getQuotedObj() } catch { q = null }
  if (!q) q = m.quoted

  // --- Protección anti-robo al owner ---
  let remitenteSticker = conn.decodeJid(q.sender || m.quoted.sender || '')

  // Si viene como LID, buscar su número real en el grupo
  if (remitenteSticker.endsWith('@lid') && participants) {
    let p = participants.find(x => conn.decodeJid(x.lid || '') === remitenteSticker || conn.decodeJid(x.id || '') === remitenteSticker)
    if (p?.id) remitenteSticker = conn.decodeJid(p.id)
  }

  let numeroRemitente = remitenteSticker.split('@')[0].replace(/[^0-9]/g, '')

  let owners = (global.owner || []).map(o => {
    let num = Array.isArray(o) ? o[0] : o
    return String(num).replace(/[^0-9]/g, '')
  })

  let stickerEsDelOwner = owners.includes(numeroRemitente)

  if (stickerEsDelOwner && !isOwner) {
    return m.reply('🚫 No le puedes robar los stickers al owner')
  }
  // --- Fin protección ---

  let msg = q.message || {}
  let tipo = Object.keys(msg)[0]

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
  let nombreBot = '𝐃𝐀𝐑𝐊 𝐁𝐎𝐓'

  let packname, author
  if (text && text.includes('|')) {
    let p = text.split('|')
    packname = p[0].trim() || nombre
    author = p.slice(1).join('|').trim() || nombreBot
  } else if (text && text.trim()) {
    packname = text.trim()
    author = nombreBot
  } else {
    packname = nombre
    author = nombreBot
  }

  let stiker
  try {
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
    console.log('Error addExif:', e.message)
    stiker = img
  }
  if (!stiker || !Buffer.isBuffer(stiker)) stiker = img

  if (!esConAudio) {
    await conn.sendMessage(m.chat, { sticker: stiker }, { quoted: m })
    return
  }

  try {
    let media = await prepareWAMessageMedia(
      { sticker: stiker },
      { upload: conn.waUploadToServer }
    )

    let nuevoSticker = media.stickerMessage
    nuevoSticker.audioMessage = stickerMsg.audioMessage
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