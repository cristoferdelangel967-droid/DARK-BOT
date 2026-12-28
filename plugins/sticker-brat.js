import fetch from 'node-fetch'

let handler = async (m, { conn, text }) => {
  if (!text) return m.reply('Escribe algo después del comando\n\nEjemplo: *.brat hola amigos*')

  await conn.sendMessage(m.chat, { react: { text: '🕒', key: m.key } })

  try {
    let url = `https://brat.caliphdev.com/api/brat?text=${encodeURIComponent(text)}`
    let res = await fetch(url)
    if (!res.ok) throw 'Error en la API'

    let buffer = Buffer.from(await res.arrayBuffer())

    await conn.sendMessage(m.chat, { sticker: buffer }, { quoted: m })
    await conn.sendMessage(m.chat, { react: { text: '✅', key: m.key } })
  } catch (e) {
    try {
      let url2 = `https://api.siputzx.my.id/api/m/brat?text=${encodeURIComponent(text)}`
      let res2 = await fetch(url2)
      let buffer2 = Buffer.from(await res2.arrayBuffer())
      await conn.sendMessage(m.chat, { sticker: buffer2 }, { quoted: m })
      await conn.sendMessage(m.chat, { react: { text: '✅', key: m.key } })
    } catch {
      await conn.sendMessage(m.chat, { react: { text: '❌', key: m.key } })
      m.reply('No pude hacer el sticker, inténtalo otra vez')
    }
  }
}

handler.help = ['brat <texto>']
handler.tags = ['sticker']
handler.command = /^brat$/i

export default handler