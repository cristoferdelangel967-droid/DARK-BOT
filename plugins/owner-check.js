let handler = async (m, { conn, text, isOwner }) => {
  if (!isOwner) return

  // Números del texto, de la mención o del citado
  let numeros = (text || '').match(/\d{7,15}/g) || []

  let mencionado = m.mentionedJid?.[0] || m.msg?.contextInfo?.mentionedJid?.[0]
  if (mencionado && mencionado.endsWith('@s.whatsapp.net')) numeros.push(mencionado.split('@')[0])
  if (!numeros.length && m.quoted?.sender?.endsWith('@s.whatsapp.net')) numeros.push(m.quoted.sender.split('@')[0])

  numeros = [...new Set(numeros.map(n => {
    n = n.replace(/[^0-9]/g, '')
    if (n.length === 10) n = '52' + n // mexicano sin lada
    return n
  }))]

  if (!numeros.length) return m.reply(
    'Pon el número o los números a revisar\n\n' +
    'Ejemplos:\n*.check 521234567890*\n*.check 521111111111 522222222222*\n*.check @usuario*'
  )
  if (numeros.length > 20) return m.reply('Máximo 20 números por vez, para que no te baneen el bot')

  await conn.sendMessage(m.chat, { react: { text: '🕒', key: m.key } })

  let txt = `🔍 *REVISIÓN DE NÚMEROS*\n\n`
  let mentions = []

  for (let numero of numeros) {
    try {
      let [res] = await conn.onWhatsApp(numero)
      if (res?.exists) {
        let jid = conn.decodeJid(res.jid)
        mentions.push(jid)
        txt += `✅ @${jid.split('@')[0]} — registrado en WhatsApp\n`
      } else {
        txt += `❌ ${numero} — no registrado o suspendido\n`
      }
    } catch {
      txt += `⚠️ ${numero} — no se pudo revisar\n`
    }
    await new Promise(r => setTimeout(r, 800)) // pausa para no saturar
  }

  await conn.sendMessage(m.chat, { react: { text: '✅', key: m.key } })
  await conn.sendMessage(m.chat, { text: txt.trim(), mentions }, { quoted: m })
}

handler.help = ['check']
handler.tags = ['owner']
handler.command = /^(check|revisar|verificar|suspendido)$/i

export default handler