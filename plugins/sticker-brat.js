import fetch from 'node-fetch'

let handler = async (m, { conn, text }) => {
  if (!text) return m.reply('Escribe algo después del comando\n\nEjemplo: *.brat hola amigos*')

  await m.react('🕒')

  try {
    let url = `https://brat.caliphdev.com/api/brat?text=${encodeURIComponent(text)}`
    let res = await fetch(url)
    if (!res.ok) throw 'Error en la API'

    let buffer = Buffer.from(await res.arrayBuffer())

    await conn.sendMessage(m.chat, { sticker: buffer }, { quoted: m })
    await m.react('✅')
  } catch (e) {
    // API de respaldo por si la primera se cae
    try {
      let url2 = `https://api.siputzx.my.id/api/m/brat?text=${encodeURIComponent(text)}`
      let res2 = await fetch(url2)
      let buffer2 = Buffer.from(await res2.arrayBuffer())
      await conn.sendMessage(m.chat, { sticker: buffer2 }, { quoted: m })
      await m.react('✅')
    } catch {
      await m.react('❌')
      m.reply('No pude hacer el sticker, inténtalo otra vez')
    }
  }
}

handler.help = ['brat <texto>']
handler.tags = ['sticker']
handler.command = /^brat$/i

export default handler