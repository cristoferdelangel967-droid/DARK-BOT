import fs from 'fs';
import os from 'node:os';
import path from 'node:path';
import youtubedl from 'youtube-dl-exec';
import { resolveMedia, pickFormat, downloadToBuffer, MAX_VIDEO_BYTES } from '../src/libraries/omdown.js';

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36';

// Link corto -> link limpio del reel: facebook.com/reel/<id>
async function expandirLink(link) {
    let final = link;
    try {
        const res = await fetch(link, {
            headers: { 'User-Agent': UA },
            redirect: 'follow',
            signal: AbortSignal.timeout(30000)
        });
        final = res.url || link;
    } catch {}

    // Si Facebook mandó al login, el reel viene escondido en el parámetro next=
    let texto = final;
    try { texto = decodeURIComponent(final); } catch {}
    const id = texto.match(/(?:reel|videos|watch\/?\?v=|video\.php\?v=)[\/=](\d{8,})/)?.[1]
        || texto.match(/[?&]v=(\d{8,})/)?.[1];
    if (id) return `https://www.facebook.com/reel/${id}`;
    return final.split('?')[0];
}

async function descargarDirecto(url) {
    const res = await fetch(url, {
        headers: { 'User-Agent': UA, 'Referer': 'https://www.facebook.com/' },
        signal: AbortSignal.timeout(300000)
    });
    if (!res.ok) throw new Error(`Descarga directa HTTP ${res.status}`);
    const buffer = Buffer.from(await res.arrayBuffer());
    if (!buffer.length) throw new Error('El video se descargó vacío');
    return buffer;
}

async function descargarConYtDlp(link) {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'fb-'));
    try {
        await youtubedl(link, {
            format: 'best[height<=720][ext=mp4]/best[ext=mp4]/best',
            output: path.join(dir, 'video.%(ext)s'),
            noPlaylist: true, noWarnings: true, quiet: true,
            addHeader: [`User-Agent: ${UA}`],
        }, { timeout: 180000, killSignal: 'SIGKILL' });
        const file = fs.readdirSync(dir).map(f => path.join(dir, f)).find(f => fs.statSync(f).isFile());
        if (!file) throw new Error('yt-dlp no dejó archivo');
        return fs.readFileSync(file);
    } finally {
        try { fs.rmSync(dir, { recursive: true, force: true }); } catch {}
    }
}

let handler = async (m, { args, conn, text, usedPrefix, command }) => {
    const idioma = global.db.data.users[m.sender]?.language || global.defaultLenguaje || 'es';
    const _translate = JSON.parse(fs.readFileSync(`./src/languages/${idioma}.json`));
    const tradutor = _translate.plugins.descargas_facebook;

    let link = (text || '').match(/https?:\/\/[^\s]+/)?.[0];
    if (!link) throw `_*${tradutor.texto1[0]}*_\n\n*${tradutor.texto1[1]}*\n\n*${tradutor.texto1[2]}* ${usedPrefix + command} https://www.facebook.com/share/v/1E5R3gRuHk/`;

    try {
        link = await expandirLink(link);
        console.log('Facebook link final:', link);

        let buffer = null;
        let errorOmdown = null;
        let errorYtDlp = null;

        for (let intento = 0; intento < 2 && !buffer; intento++) {
            try {
                if (intento) await new Promise(r => setTimeout(r, 3000));
                const resolved = await resolveMedia(link);
                const data = resolved?.data || resolved || {};
                const format = pickFormat(data, 'video') || pickFormat(resolved, 'video');

                if (!format) {
                    const slides = data.slides || resolved?.slides || data.images || [];
                    if (slides.length) {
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
                    throw new Error('Omdown no devolvió video');
                }

                try {
                    buffer = await downloadToBuffer(resolved, format, MAX_VIDEO_BYTES);
                } catch (e) {
                    const urlDirecta = format.url || format.downloadUrl || format.src || format.link;
                    if (!urlDirecta) throw e;
                    buffer = await descargarDirecto(urlDirecta);
                }
            } catch (e) {
                errorOmdown = e;
                console.log(`Omdown intento ${intento + 1} falló:`, e.message);
            }
        }

        if (!buffer) {
            try {
                buffer = await descargarConYtDlp(link);
            } catch (e) {
                errorYtDlp = e;
                console.log('yt-dlp (facebook) falló:', e.message);
                throw new Error(`Omdown: ${errorOmdown?.message || '?'}\nyt-dlp: ${String(errorYtDlp?.stderr || errorYtDlp?.message || '?').slice(-300)}`);
            }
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