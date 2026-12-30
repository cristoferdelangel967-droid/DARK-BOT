import { phoneOf } from '../src/libraries/lid.js';

let handler = async (m, { conn, args, usedPrefix, isOwner, isROwner }) => {
  if (!isOwner && !isROwner) return m.reply('❌ No te reconoce como owner')
  if (!args[0]) return m.reply(`Pon el número del grupo\nEjemplo: *${usedPrefix}entrargrupo 3*\n\nPrimero pon *${usedPrefix}misgrupos*`)

  let jid, nombre

  // Por link de invitación
  let codigo = args[0].match(/chat\.whatsapp\.com\/([A-Za-z0-9]+)/)?.[1]
  if (codigo) {
    let info = await conn.groupGetInviteInfo(codigo).catch(() => null)
    if (!info) return m.reply('❌ No pude obtener info de ese link')
    jid = info.id
    nombre = info.subject
  } else {
    if (!global.listaGrupos?.length) return m.reply(`Primero pon *${usedPrefix}misgrupos* para ver la lista`)
    let grupo = global.listaGrupos[parseInt(args[0]) - 1]
    if (!grupo) return m.reply('❌ Ese número no está en la lista')
    jid = grupo.id
    nombre = grupo.subject
  }

  // Tu número real (resuelve el LID)
  let miJid = phoneOf(conn.resolveUser?.(m.sender)?.jid || m.sender) + '@s.whatsapp.net'

  let metadata = await conn.groupMetadata(jid).catch(() => null)
  if (!metadata) return m.reply('❌ No pude leer ese grupo, chance el bot ya no está ahí')

  let participantes = metadata.participants || []

  // Sacar el número real de un participante aunque venga como LID
  const numeroDe = (p) => phoneOf(
    p.phoneNumber ||
    conn.resolveUser?.(p.id)?.jid ||
    p.jid ||
    p.id
  )

  let botNumero = phoneOf(conn.user.id)
  let botEsAdmin = participantes.some(p => numeroDe(p) === botNumero && p.admin)
  let yaEstas = participantes.some(p => numeroDe(p) === phoneOf(miJid))

  if (yaEstas) return m.reply(`Ya estás en *${nombre}*`)

  if (!botEsAdmin) {
    return m.reply(`❌ No soy admin en *${nombre}*, no te puedo meter ni darte el link`)
  }

  // Si ya pediste entrar y está pendiente, te aprueba
  let aprobado = await conn.groupRequestParticipantsUpdate(jid, [miJid], 'approve').catch(() => null)
  if (String(aprobado?.[0]?.status) === '200') {
    return m.reply(`✅ Te aprobé la entrada a *${nombre}*`)
  }

  // Intentar agregarte directo
  let resultado = await conn.groupParticipantsUpdate(jid, [miJid], 'add').catch(() => null)
  let status = String(resultado?.[0]?.status || '')

  if (status === '200') return m.reply(`✅ Ya te metí a *${nombre}*`)

  // 403 = tu privacidad no deja que te agreguen, 408 = quedó pendiente de aprobación
  let linkCodigo = await conn.groupInviteCode(jid).catch(() => null)
  if (linkCodigo) {
    return m.reply(`⚠️ No te pude agregar directo${status === '403' ? ' por tu privacidad' : ''}, entra con el link:\nhttps://chat.whatsapp.com/${linkCodigo}\n\nSi pide aprobación, vuelve a poner *${usedPrefix}entrargrupo ${args[0]}* y te apruebo`)
  }
  return m.reply(`❌ No se pudo entrar a *${nombre}* (status ${status || 'desconocido'})`)
}

handler.help = ['entrargrupo']
handler.tags = ['owner']
handler.command = /^(entrargrupo|joingc|meteme)$/i

export default handler