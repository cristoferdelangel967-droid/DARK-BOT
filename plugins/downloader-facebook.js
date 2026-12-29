import fs from 'fs';
import { resolveMedia, pickFormat, downloadToBuffer, MAX_VIDEO_BYTES } from '../src/libraries/omdown.js';

let handler = async (m, { args, conn, text, usedPrefix, command }) => {
    const idioma = global.db.data.users[m.sender]?.language || global.defaultLenguaje || 'es';
    const _translate = JSON.parse(fs.readFileSync(`./src/languages/${idioma}.json`));
    const tradutor = _translate.plugins.descargas_facebook;

    // Sacar el link aunque venga con texto alrededor
    const link = (text || '').match(/https?:\/\/[^\s]+/)?.[0];
    if (!link) throw `_*${tradutor.texto1[0]}*_\n\n*${tradutor.texto1[1]}*\n\n*${tradutor.texto1[2]}* ${usedPrefix + command} https://www.facebook.com/share/v/1E5R3gRuHk/`;

    try {
        const resolved = await resolveMedia(link);
        // Los datos pueden venir en resolved.data o directo en resolved
        const data = resolved?.data || resolved || {};
        const format = pickFormat(data, 'video') || pickFormat(resolved, 'video');

        if (!format) {
            const slides = data.slides || resolved?.slides || data.images || [];
            if (!slides.length) return await conn.sendMessage(m.chat, { text: '*[ ❌ ] No se encontraron enlaces de descarga.*' }, { quoted: m });
            for (const slide of slides.slice(0, 10)) {
                const media = typeof slide === 'string' ? slide : (slide.url || slide.previewUrl || slide.thumbnailUrl || slide.src);
                if (!media) continue;
                try {
                    await conn.sendMessage(m.chat, { image: { url: media }, caption: `*[📥] Facebook Downloader*` }, { quoted: m });
                } catch (err) {
                    console.log(`Error enviando ${media}:`, err.message);
                }
            }
            return;
        }

        let buffer;
        try {
            buffer = await downloadToBuffer(resolved, format, MAX_VIDEO_BYTES);
        } catch (e) {
            console.log('downloadToBuffer falló, descarga directa:', e.message);
            const urlDirecta = format.url || format.downloadUrl || format.src || format.link;
            if (!urlDirecta) throw e;
            const res = await fetch(urlDirecta, {
                headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36' },
                signal: AbortSignal.timeout(300000)
            });
            if (!res.ok) throw new Error(`Descarga directa HTTP ${res.status}`);
            buffer = Buffer.from(await res.arrayBuffer());
        }

        if (!buffer?.length) throw new Error('El video se descargó vacío');
        if (MAX_VIDEO_BYTES && buffer.length > MAX_VIDEO_BYTES) throw new Error('El video es demasiado grande para WhatsApp');

        await conn.sendMessage(m.chat, {
            video: buffer,
            caption: `*📥 Descarga de facebook exitosa!*`,
            fileName: 'facebook.mp4',
            mimetype: 'video/mp4'
        }, { quoted: m });

    } catch (error) {
        console.log('Error en downloader:', error);
        return await conn.sendMessage(m.chat, { text: `*[❌] Ocurrió un error:*\n${error.message || error}` }, { quoted: m });
    }
};

handler.command = /^(facebook|fb|facebookdl|fbdl|facebook2|fb2|facebookdl2|fbdl2|facebook3|fb3|facebookdl3|fbdl3|facebook4|fb4|facebookdl4|fbdl4|facebook5|fb5|facebookdl5|fbdl5)$/i;
handler.tags = ['downloader'];
handler.limit = 1;
handler.help = ['facebook'];
export default handler;