import fetch from 'node-fetch'
import { sticker } from '../src/libraries/sticker.js'

let handler = async (m, { conn, text }) => {
  if (!text) return m.reply('Escribe algo después del comando\n\nEjemplo: *.brat hola amigos*')

  await conn.sendMessage(m.chat, { react: { text: '🕒', key: m.key } })

  try {
    let url = `https://brat.caliphdev.com/api/brat?text=${encodeURIComponent(text)}`
    let res = await fetch(url)
    let buffer = Buffer.from(await res.arrayBuffer())

    // Aquí se convierte a sticker de verdad
    let stiker = await sticker(buffer, false, global.packname, global.author)

    await conn.sendMessage(m.chat, { sticker: stiker }, { quoted: m })
    await conn.sendMessage(m.chat, { react: { text: '✅', key: m.key } })
  } catch (e) {
    console.log(e)
    await conn.sendMessage(m.chat, { react: { text: '❌', key: m.key } })
    m.reply('No pude hacer el sticker, inténtalo otra vez')
  }
}

handler.help = ['brat <texto>']
handler.tags = ['sticker']
handler.command = /^brat$/i

export default handler