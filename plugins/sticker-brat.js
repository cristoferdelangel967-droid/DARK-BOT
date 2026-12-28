import fetch from 'node-fetch'

let handler = async (m, { conn, text }) => {
  if (!text) return m.reply('Escribe algo después del comando\n\nEjemplo: *.brat hola amigos*')

  await conn.sendMessage(m.chat, { react: { text: '🕒', key: m.key } })

  try {
    let url = `https://api.siputzx.my.id/api/m/brat?text=${encodeURIComponent(text)}`
    let res = await fetch(url)
    if (!res.ok) throw new Error('API caída: ' + res.status)
    let buffer = Buffer.from(await res.arrayBuffer())

    await conn.sendFile(m.chat, buffer, 'brat.webp', '', m, true)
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