let handler = async (m) => {
  console.log('>>> PRUEBA GRUPOS EJECUTADA por', m.sender)
  await m.reply('✅ Sí me ejecuté')
}

handler.help = ['grupos']
handler.tags = ['owner']
handler.customPrefix = /^\.?grupos$/i
handler.command = new RegExp

export default handler