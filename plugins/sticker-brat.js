import fetch from 'node-fetch'
import sharp from 'sharp'

let handler = async (m, { conn, text }) => {
  if (!text) return m.reply('Escribe algo después del comando\n\nEjemplo: *.brat hola amigos*')

  await conn.sendMessage(m.chat, { react: { text: '🕒', key: m.key } })

  try {
    let url = `https://api.siputzx.my.id/api/m/brat?text=${encodeURIComponent(text)}`
    let res = await fetch(url)
    if (!res.ok) throw new Error('API caída: ' + res.status)
    let buffer = Buffer.from(await res.arrayBuffer())

    // Forzar tamaño sticker 512x512
    let stickerBuffer = await sharp(buffer)
      .resize(512, 512, {
        fit: 'contain',
        background: { r: 255, g: 255, b: 255, alpha: 1 }
      })
      .webp()
      .toBuffer()

    await conn.sendMessage(m.chat, { sticker: stickerBuffer }, { quoted: m })
    await conn.sendMessage(m.chat, { react: { text: '✅', key: m.key } })
  } catch (e) {
    await conn.sendMessage(m.chat, { react: { text: '❌', key: m.key } })
    m.reply('Error: ' + e.message)
  }
}

handler.help = ['brat <texto>']
handler.tags = ['sticker']
handler.command = /^brat$/i

export default handler