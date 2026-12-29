import fs from 'fs';
import os from 'node:os';
import path from 'path';
import { fileURLToPath } from 'node:url';
import { spawn } from 'child_process';
import { Readable } from 'node:stream';

const webStreamFetch = async (input, init) => {
    const res = await fetch(input, init);
    if (res.body && typeof res.body.getReader !== 'function') {
        try {
            return new Response(Readable.toWeb(res.body), { status: res.status, statusText: res.statusText, headers: res.headers });
        } catch {
            return res;
        }
    }
    return res;
};
import yts from 'yt-search';
import abDownloader from 'ab-downloader';
import NodeID3 from 'node-id3';
import { Ytdl, Quality, chooseFormat } from '@distube/ytdl-core';
import youtubedl from 'youtube-dl-exec';
const { youtube: abYoutube } = abDownloader;

function parseCookies(input = null) {
    if (input === false || input === '') return '';
    if (input && typeof input === 'string' && input.includes('=')) return input.trim();
    if (input && typeof input === 'string' && fs.existsSync(input)) {
        try {
            return fs.readFileSync(input, 'utf8')
                .split('\n').map((line) => line.trim())
                .filter((line) => line && (!line.startsWith('#') || line.startsWith('#HttpOnly_')))
                .map((line) => {
                    const clean = line.replace(/^#HttpOnly_/, '');
                    const parts = clean.includes('\t') ? clean.split('\t') : clean.split(/\s+/);
                    return parts.length >= 7 ? `${parts[5]}=${parts[6]}` : line;
                }).join('; ');
        } catch { return ''; }
    }
    const ytMusicPath = fileURLToPath(new URL('ytmusic.txt', import.meta.url));
    const ytCookPath = fileURLToPath(new URL('ytcook.txt', import.meta.url));
    const target = fs.existsSync(ytMusicPath) ? ytMusicPath
        : fs.existsSync('ytmusic.txt') ? 'ytmusic.txt'
        : fs.existsSync(ytCookPath) ? ytCookPath
        : fs.existsSync('ytcook.txt') ? 'ytcook.txt' : '';
    if (!target) return '';
    try {
        return fs.readFileSync(target, 'utf8')
            .split('\n').map((line) => line.trim())
            .filter((line) => line && (!line.startsWith('#') || line.startsWith('#HttpOnly_')))
            .map((line) => {
                const clean = line.replace(/^#HttpOnly_/, '');
                const parts = clean.includes('\t') ? clean.split('\t') : clean.split(/\s+/);
                return parts.length >= 7 ? `${parts[5]}=${parts[6]}` : line;
            }).join('; ');
    } catch { return ''; }
}
const YT_COOKIE_PATH = fileURLToPath(new URL('ytmusic.txt', import.meta.url));
function currentCookie() {
    return parseCookies() || '';
}
function cookieIsNetscape() {
    try {
        return fs.readFileSync(YT_COOKIE_PATH, 'utf8').split('\n').some((line) => line.split('\t').length >= 7);
    } catch { return false; }
}
function ytDlpCookieFlags() {
    const cookie = currentCookie();
    if (!cookie) return {};
    if (cookieIsNetscape()) return { cookies: YT_COOKIE_PATH };
    return { addHeader: [`Cookie: ${cookie}`] };
}
function pushStartupNotice(text) {
    if (!Array.isArray(globalThis.startupNotices)) globalThis.startupNotices = [];
    globalThis.startupNotices.push({ time: Date.now(), text });
}
let yt;
let lastCookie = '';
try {
    const initialCookie = currentCookie();
    yt = new Ytdl(initialCookie ? { cookie: initialCookie, fetch: webStreamFetch } : { fetch: webStreamFetch });
    lastCookie = initialCookie;
} catch (e) {
    pushStartupNotice('Cookies de YouTube inválidas en ytmusic.txt, ytdl-core sin sesión: ' + e.message);
    yt = new Ytdl({ fetch: webStreamFetch });
    lastCookie = '';
}
if (lastCookie) pushStartupNotice('Cookies de YouTube cargadas desde src/libraries/ytmusic.txt.');
else pushStartupNotice('Sin cookies de YouTube (src/libraries/ytmusic.txt no encontrado o vacío): súbelas desde el panel, las descargas pueden fallar si YouTube marca la IP como bot.');

async function lookupYtdlInfo(url) {
    const cookie = currentCookie();
    if (cookie !== lastCookie) {
        try { yt.setCookie(cookie || undefined); lastCookie = cookie; } catch (e) { console.log('⚠️ No se pudo aplicar la cookie de YouTube:', e.message); }
    }
    const attempts = cookie ? [[yt, 2], [new Ytdl({ fetch: webStreamFetch }), 1]] : [[yt, 2]];
    let lastErr;
    for (const [inst, n] of attempts) {
        for (let i = 0; i < n; i++) {
            try {
                return { info: await inst.getInfo(url), yt: inst };
            } catch (e) {
                lastErr = e;
                await new Promise((r) => setTimeout(r, 2000));
            }
        }
    }
    throw lastErr;
}

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36';
const MAX_AUDIO_BYTES = 100 * 1024 * 1024;
const MAX_VIDEO_BYTES = 200 * 1024 * 1024;

export function bestThumb(thumbs = []) {
    return (thumbs[thumbs.length - 1] || thumbs[0] || {}).url || null;
}

export function normalizeVideo(v) {
    return {
        videoId: v.videoId,
        url: v.url || `https://www.youtube.com/watch?v=${v.videoId}`,
        title: v.title || '',
        type: 'video',
        author: {
            name: v.author?.name || 'YouTube',
            url: v.author?.url || '',
        },
        duration: { seconds: v.seconds || 0, timestamp: v.timestamp || '0:00' },
        timestamp: v.timestamp || '0:00',
        thumbnail: v.thumbnail || v.image || `https://img.youtube.com/vi/${v.videoId}/hqdefault.jpg`,
        views: v.views || 0,
        ago: v.ago || '',
    };
}

async function ytsWithRetry(args, tries = 3) {
    let lastErr;
    for (let i = 0; i < tries; i++) {
        try {
            return await yts(args);
        } catch (e) {
            lastErr = e;
            if (i < tries - 1) await new Promise((r) => setTimeout(r, 2000));
        }
    }
    throw lastErr;
}

function fmtDuration(sec) {
    const s = Math.max(0, Math.floor(sec || 0));
    const h = Math.floor(s / 3600);
    const m = Math.floor((s % 3600) / 60);
    const r = s % 60;
    return h ? `${h}:${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}` : `${m}:${String(r).padStart(2, '0')}`;
}

function normalizeYtDlpEntry(e) {
    const videoId = e.id;
    const thumbs = (e.thumbnails || []).filter((t) => t?.url);
    const thumb = thumbs[thumbs.length - 1]?.url || `https://img.youtube.com/vi/${videoId}/hqdefault.jpg`;
    const seconds = e.duration || 0;
    return {
        videoId,
        url: e.url || `https://youtube.com/watch?v=${videoId}`,
        title: e.title || '',
        type: 'video',
        author: { name: e.uploader || e.channel || 'YouTube', url: e.uploader_url || e.channel_url || '' },
        duration: { seconds, timestamp: fmtDuration(seconds) },
        timestamp: fmtDuration(seconds),
        thumbnail: thumb,
        views: e.view_count || 0,
        ago: '',
    };
}

async function searchViaYtDlp(query, limit = 1) {
    const out = await youtubedl(`ytsearch${limit}:${query}`, {
        dumpSingleJson: true, flatPlaylist: true, noWarnings: true, quiet: true,
        ...ytDlpCookieFlags(),
    }, { timeout: 60000, killSignal: 'SIGKILL' });
    const entries = (out?.entries || []).filter((e) => e?.id);
    return entries.map(normalizeYtDlpEntry);
}

export async function searchMusic(query, filter = 'songs') {
    try {
        const res = await ytsWithRetry(query);
        const pick = (res?.videos || []).find((v) => v && v.videoId) || null;
        if (pick) return normalizeVideo(pick);
        console.log('❌ Búsqueda yt-search sin resultados para:', query);
    } catch (e) {
        console.log(`❌ Búsqueda yt-search falló:`, e.message);
    }
    try {
        const [first] = await searchViaYtDlp(query, 1);
        if (first) {
            console.log('✅ Búsqueda por yt-dlp (respaldo):', first.title);
            return first;
        }
        console.log('❌ Búsqueda yt-dlp (respaldo) sin resultados para:', query);
    } catch (e) {
        console.log('❌ Búsqueda yt-dlp (respaldo) falló:', e.message);
    }
    return null;
}

export async function searchMusicList(query, filter = 'videos', limit = 20) {
    try {
        const res = await ytsWithRetry(query);
        const items = (res?.videos || []).filter((v) => v && v.videoId);
        if (items.length) return items.slice(0, limit).map(normalizeVideo);
        console.log('❌ Búsqueda yt-search sin resultados para:', query);
    } catch (e) {
        console.log(`❌ Búsqueda yt-search falló:`, e.message);
    }
    try {
        const items = await searchViaYtDlp(query, limit);
        if (items.length) {
            console.log(`✅ Búsqueda por yt-dlp (respaldo): ${items.length} resultados`);
            return items;
        }
        console.log('❌ Búsqueda yt-dlp (respaldo) sin resultados para:', query);
    } catch (e) {
        console.log('❌ Búsqueda yt-dlp (respaldo) falló:', e.message);
    }
    return [];
}

async function downloadDirectFile(url, maxBytes = MAX_VIDEO_BYTES) {
    const res = await fetch(url, {
        headers: { 'User-Agent': UA },
        signal: AbortSignal.timeout(600000),
    });
    if (!res.ok) throw new Error(`Descarga directa falló (HTTP ${res.status})`);
    const buffer = Buffer.from(await res.arrayBuffer());
    if (!buffer.length) throw new Error('Descarga directa vacía');
    if (buffer.length > maxBytes) throw new Error(`Archivo demasiado grande (>${Math.round(maxBytes / 1048576)} MB)`);
    return buffer;
}

const INVIDIOUS_INSTANCES = ['https://yt.chocolatemoo53.com'];

async function fetchInvidiousFormats(videoId) {
    let lastErr;
    for (const base of INVIDIOUS_INSTANCES) {
        try {
            const res = await fetch(`${base}/api/v1/videos/${videoId}`, {
                headers: { Accept: 'application/json', 'User-Agent': UA },
                signal: AbortSignal.timeout(30000),
            });
            if (!res.ok) throw new Error(`Invidious HTTP ${res.status}`);
            const data = await res.json();
            const formats = Array.isArray(data?.adaptiveFormats) ? data.adaptiveFormats : [];
            if (!formats.length) throw new Error('Invidious sin formatos');
            return { formats, base };
        } catch (e) {
            lastErr = e;
        }
    }
    throw lastErr || new Error('Invidious sin respuesta');
}

async function downloadInvidiousFormat(base, videoId, format, maxBytes) {
    const itag = format?.itag;
    if (itag) {
        try {
            return await downloadDirectFile(`${base}/latest_version?id=${videoId}&itag=${itag}&local=true`, maxBytes);
        } catch (e) {
            console.log(`❌ Proxy Invidious (itag ${itag}) falló, reintento con URL directa:`, e.message);
        }
    }
    return downloadDirectFile(format.url, maxBytes);
}

function invidiousHeight(f) {
    const m = /^(\d+)p$/.exec(f?.qualityLabel || '');
    return m ? parseInt(m[1], 10) : 0;
}

function invidiousBitrate(f) {
    return parseInt(f?.bitrate || '0', 10) || 0;
}

function isAudioFormat(f) {
    return (f?.type || '').startsWith('audio/');
}

function isVideoFormat(f) {
    return (f?.type || '').startsWith('video/');
}

function pickInvidiousAudio(formats) {
    const audios = formats.filter(isAudioFormat).filter((f) => f?.url);
    if (!audios.length) return null;
    const byBitrate = (a, b) => invidiousBitrate(b) - invidiousBitrate(a);
    return audios.filter((f) => (f.type || '').includes('audio/mp4') && (f.type || '').includes('mp4a.40.2')).sort(byBitrate)[0]
        || audios.filter((f) => (f.type || '').includes('audio/mp4')).sort(byBitrate)[0]
        || [...audios].sort(byBitrate)[0];
}

function pickInvidiousVideo(formats) {
    const videos = formats.filter(isVideoFormat).filter((f) => f?.url);
    if (!videos.length) return null;
    const upTo720 = (list) => list.filter((f) => invidiousHeight(f) > 0 && invidiousHeight(f) <= 720)
        .sort((a, b) => invidiousHeight(b) - invidiousHeight(a) || invidiousBitrate(b) - invidiousBitrate(a))[0] || null;
    return upTo720(videos.filter((f) => (f.type || '').includes('video/mp4') && (f.type || '').includes('avc1')))
        || upTo720(videos.filter((f) => (f.type || '').includes('video/mp4')))
        || upTo720(videos);
}

async function convertAudioToMp3(buffer, ext = 'm4a') {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mp3-'));
    const inFile = path.join(dir, 'in.' + ext);
    const outFile = path.join(dir, 'out.mp3');
    try {
        fs.writeFileSync(inFile, buffer);
        await new Promise((resolve, reject) => {
            const ff = spawn('ffmpeg', ['-y', '-i', inFile, '-codec:a', 'libmp3lame', '-b:a', '128k', outFile], { stdio: 'ignore', timeout: 120000 });
            ff.on('error', reject);
            ff.on('close', (code) => (code === 0 ? resolve() : reject(new Error('ffmpeg ' + code))));
        });
        const mp3 = fs.readFileSync(outFile);
        if (!mp3.length) throw new Error('ffmpeg devolvió MP3 vacío');
        return mp3;
    } finally {
        try { fs.rmSync(dir, { recursive: true, force: true }); } catch {}
    }
}

const YTDOWNLOADER_TECH = 'https://ytdownloader.tech';
const YTDT_HEADERS = {
    'User-Agent': 'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/147.0.0.0 Mobile Safari/537.36',
    'Accept': '*/*',
    'Accept-Language': 'id-ID,id;q=0.9',
    'Origin': YTDOWNLOADER_TECH,
    'Referer': YTDOWNLOADER_TECH + '/',
};

async function ytdtResolve(videoId) {
    const url = `https://www.youtube.com/watch?v=${videoId}`;
    let lastErr = null;
    for (let attempt = 0; attempt < 3; attempt++) {
        if (attempt) await new Promise((r) => setTimeout(r, attempt === 1 ? 2500 : 5000));
        const res = await fetch(YTDOWNLOADER_TECH + '/api/resolve', {
            method: 'POST',
            headers: { ...YTDT_HEADERS, 'Content-Type': 'application/json' },
            body: JSON.stringify({ url }),
            signal: AbortSignal.timeout(60000),
        });
        const data = await res.json().catch(() => null);
        if (res.status === 200 && data?.videoId) return data;
        if (res.status !== 503) throw new Error(data?.error || `ytdownloader.tech resolve HTTP ${res.status}`);
        lastErr = new Error(data?.error || 'ytdownloader.tech ocupado (503)');
    }
    throw lastErr || new Error('ytdownloader.tech resolve sin respuesta');
}

async function ytdtPrepare(body, maxPoll) {
    const start = await fetch(YTDOWNLOADER_TECH + '/api/prepare', {
        method: 'POST',
        headers: { ...YTDT_HEADERS, 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(60000),
    });
    const startData = await start.json().catch(() => null);
    if (!startData?.job) return null;
    if (startData.status === 'ready') return startData;
    for (let i = 0; i < maxPoll; i++) {
        await new Promise((r) => setTimeout(r, 1000));
        const poll = await fetch(YTDOWNLOADER_TECH + '/api/prepare?job=' + encodeURIComponent(startData.job), {
            headers: YTDT_HEADERS,
            signal: AbortSignal.timeout(30000),
        });
        if (poll.status === 429) continue;
        if (poll.status === 404) return null;
        const data = await poll.json().catch(() => null);
        if (data?.status === 'ready') return data;
    }
    return null;
}

async function getMediaBufferViaYtdownloaderTech(videoId, want) {
    const meta = await ytdtResolve(videoId);
    if (want === 'audio') {
        if (!meta.mp3?.formatId) throw new Error('ytdownloader.tech sin formato de audio');
        const view = await ytdtPrepare({ videoId: meta.videoId, formatId: meta.mp3.formatId, media: 'audio', title: meta.title, artist: meta.channel }, 45);
        if (!view?.token) throw new Error('ytdownloader.tech no preparó el audio');
        const mp3Url = `${YTDOWNLOADER_TECH}/api/mp3?token=${encodeURIComponent(view.token)}&bitrate=128`;
        const buffer = await downloadDirectFile(mp3Url, MAX_AUDIO_BYTES);
        return { buffer, mimeType: 'audio/mpeg', ext: 'mp3' };
    }
    const formats = (meta.video || []).slice().sort((a, b) => b.height - a.height);
    const pick = formats.find((f) => f.height <= 720) || formats[0];
    if (!pick) throw new Error('ytdownloader.tech sin formatos de video');
    const view = await ytdtPrepare({ videoId: meta.videoId, formatId: pick.formatId, media: 'video' }, 30);
    const dlUrl = view?.url || (view?.saveUrl ? YTDOWNLOADER_TECH + view.saveUrl : null);
    if (!dlUrl) throw new Error('ytdownloader.tech no preparó el video');
    const buffer = await downloadDirectFile(dlUrl, MAX_VIDEO_BYTES);
    return { buffer: await remuxMp4(buffer), mimeType: 'video/mp4' };
}

async function getMediaBufferViaVercel(videoId, want) {
    const base = (process.env.YT_PROXY_URL || 'https://mystic-yt-proxy.vercel.app').replace(/\/+$/, '');
    const key = process.env.YT_PROXY_KEY;
    if (!key) throw new Error('Proxy Vercel sin configurar (falta YT_PROXY_KEY)');
    const q = `videoId=${videoId}&key=${encodeURIComponent(key)}`;
    if (want === 'audio') {
        const buffer = await downloadDirectFile(`${base}/api/yt?${q}&part=audio`, MAX_AUDIO_BYTES);
        try {
            const mp3 = await convertAudioToMp3(buffer, 'm4a');
            return { buffer: mp3, mimeType: 'audio/mpeg', ext: 'mp3' };
        } catch (e) {
            console.log('❌ Conversión a MP3 (Vercel) falló, se manda el audio original:', e.message);
            return { buffer, mimeType: 'audio/mp4', ext: 'm4a' };
        }
    }
    const [videoBuffer, audioBuffer] = await Promise.all([
        downloadDirectFile(`${base}/api/yt?${q}&part=video`, MAX_VIDEO_BYTES),
        downloadDirectFile(`${base}/api/yt?${q}&part=audio`, MAX_AUDIO_BYTES)
    ]);
    const buffer = await muxVideoAudio(videoBuffer, audioBuffer, 'm4a');
    return { buffer, mimeType: 'video/mp4' };
}

async function getMediaBufferViaInvidious(videoId, want) {
    const { formats, base } = await fetchInvidiousFormats(videoId);
    if (want === 'audio') {
        const format = pickInvidiousAudio(formats);
        if (!format?.url) throw new Error('Invidious sin formato de audio');
        const buffer = await downloadInvidiousFormat(base, videoId, format, MAX_AUDIO_BYTES);
        const ext = (format.type || '').includes('audio/mp4') ? 'm4a' : 'webm';
        try {
            const mp3 = await convertAudioToMp3(buffer, ext);
            return { buffer: mp3, mimeType: 'audio/mpeg', ext: 'mp3' };
        } catch (e) {
            console.log('❌ Conversión a MP3 (Invidious) falló, se manda el audio original:', e.message);
            return { buffer, mimeType: ext === 'm4a' ? 'audio/mp4' : 'audio/webm', ext };
        }
    }
    const videoFormat = pickInvidiousVideo(formats);
    if (!videoFormat?.url) throw new Error('Invidious sin formato de video hasta 720p');
    const audioFormat = pickInvidiousAudio(formats);
    if (!audioFormat?.url) throw new Error('Invidious sin formato de audio para el video');
    const [videoBuffer, audioBuffer] = await Promise.all([
        downloadInvidiousFormat(base, videoId, videoFormat, MAX_VIDEO_BYTES),
        downloadInvidiousFormat(base, videoId, audioFormat, MAX_AUDIO_BYTES)
    ]);
    const audioExt = (audioFormat.type || '').includes('audio/mp4') ? 'm4a' : 'webm';
    const buffer = await muxVideoAudio(videoBuffer, audioBuffer, audioExt);
    return { buffer, mimeType: 'video/mp4' };
}

async function getMediaBufferViaAbDownloader(videoId, want) {
    const data = await abYoutube(`https://www.youtube.com/watch?v=${videoId}`);
    if (!data || data.status === false) throw new Error(data?.message || 'ab-downloader sin resultado');
    if (want === 'audio') {
        if (!data.mp3) throw new Error('ab-downloader sin enlace de audio');
        const buffer = await downloadDirectFile(data.mp3, MAX_AUDIO_BYTES);
        return { buffer, mimeType: 'audio/mpeg', ext: 'mp3' };
    }
    if (!data.mp4) throw new Error('ab-downloader sin enlace de video');
    const buffer = await downloadDirectFile(data.mp4, MAX_VIDEO_BYTES);
    return { buffer, mimeType: 'video/mp4' };
}

async function streamToBuffer(stream, maxBytes, label) {
    const chunks = [];
    let total = 0;
    const timer = setTimeout(() => stream.destroy(new Error('Descarga ytdl-core agotó el tiempo')), 180000);
    try {
        for await (const chunk of stream) {
            total += chunk.length;
            if (total > maxBytes) throw new Error(`Archivo demasiado grande (>${Math.round(maxBytes / 1048576)} MB)`);
            chunks.push(chunk);
        }
    } finally {
        clearTimeout(timer);
    }
    const buffer = Buffer.concat(chunks);
    if (!buffer.length) throw new Error(`Descarga vacía (ytdl-core, ${label})`);
    return buffer;
}

async function muxVideoAudio(videoBuffer, audioBuffer, audioExt = 'm4a') {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mux-'));
    const inVideo = path.join(dir, 'video.mp4');
    const inAudio = path.join(dir, 'audio.' + audioExt);
    const outFile = path.join(dir, 'out.mp4');
    try {
        fs.writeFileSync(inVideo, videoBuffer);
        fs.writeFileSync(inAudio, audioBuffer);
        await new Promise((resolve, reject) => {
            const ff = spawn('ffmpeg', ['-y', '-i', inVideo, '-i', inAudio, '-c', 'copy', '-movflags', '+faststart', outFile], { stdio: 'ignore', timeout: 120000 });
            ff.on('error', reject);
            ff.on('close', (code) => (code === 0 ? resolve() : reject(new Error('ffmpeg ' + code))));
        });
        return fs.readFileSync(outFile);
    } finally {
        try { fs.rmSync(dir, { recursive: true, force: true }); } catch {}
    }
}

async function getMediaBufferViaYtdl(videoId, want) {
    const url = `https://www.youtube.com/watch?v=${videoId}`;
    const { info, yt: ytInst } = await lookupYtdlInfo(url);
    if (want === 'audio') {
        const format = chooseFormat(info.formats, { quality: Quality.HighestAudio, filter: { hasAudio: true, hasVideo: false } });
        const buffer = await streamToBuffer(ytInst.download(info, { format }), MAX_AUDIO_BYTES, 'audio');
        const mimeType = (format.mimeType || '').split(';')[0].trim() || 'audio/mp4';
        const ext = format.container === 'webm' ? 'webm' : 'm4a';
        return { buffer, mimeType, ext };
    }
    let videoFormat;
    try {
        videoFormat = chooseFormat(info.formats, { quality: Quality.HighestVideo, filter: (f) => f.hasVideo && !f.hasAudio && f.container === 'mp4' && (f.height || 0) <= 720 && ((f.videoCodec || '') + (f.mimeType || '')).includes('avc1') });
    } catch {
        try {
            videoFormat = chooseFormat(info.formats, { quality: Quality.HighestVideo, filter: (f) => f.hasVideo && !f.hasAudio && f.container === 'mp4' && (f.height || 0) <= 720 });
        } catch {
            videoFormat = chooseFormat(info.formats, { quality: Quality.HighestVideo, filter: (f) => f.hasVideo && !f.hasAudio && (f.height || 0) <= 720 });
        }
    }
    let audioFormat;
    try {
        audioFormat = chooseFormat(info.formats, { quality: Quality.HighestAudio, filter: { hasAudio: true, hasVideo: false, container: 'mp4' } });
    } catch {
        audioFormat = chooseFormat(info.formats, { quality: Quality.HighestAudio, filter: { hasAudio: true, hasVideo: false } });
    }
    const [videoBuffer, audioBuffer] = await Promise.all([
        streamToBuffer(ytInst.download(info, { format: videoFormat }), MAX_VIDEO_BYTES, 'video'),
        streamToBuffer(ytInst.download(info, { format: audioFormat }), MAX_AUDIO_BYTES, 'audio')
    ]);
    const audioExt = audioFormat.container === 'webm' ? 'webm' : 'm4a';
    const buffer = await muxVideoAudio(videoBuffer, audioBuffer, audioExt);
    return { buffer, mimeType: 'video/mp4' };
}

async function remuxMp4(buffer) {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'remux-'));
    const inFile = path.join(dir, 'in.mp4');
    const outFile = path.join(dir, 'out.mp4');
    try {
        fs.writeFileSync(inFile, buffer);
        await new Promise((resolve, reject) => {
            const ff = spawn('ffmpeg', ['-y', '-i', inFile, '-c', 'copy', '-movflags', '+faststart', outFile], { stdio: 'ignore', timeout: 120000 });
            ff.on('error', reject);
            ff.on('close', (code) => (code === 0 ? resolve() : reject(new Error('ffmpeg ' + code))));
        });
        return fs.readFileSync(outFile);
    } catch (e) {
        console.log('❌ remux MP4 falló, se manda el original:', e.message);
        return buffer;
    } finally {
        try { fs.rmSync(dir, { recursive: true, force: true }); } catch {}
    }
}

export async function getVideoInfo(videoId) {
    let info;
    try {
        info = await ytsWithRetry({ videoId });
    } catch (e) {
        console.log(`❌ Info del video por yt-search falló:`, e.message);
    }
    if (info?.title) {
        return {
            videoId,
            url: `https://youtu.be/${videoId}`,
            title: info.title,
            author: { name: info.author?.name || 'YouTube' },
            duration: { seconds: info.seconds || 0, timestamp: info.timestamp || '0:00' },
            thumbnail: info.thumbnail || info.image || `https://img.youtube.com/vi/${videoId}/maxresdefault.jpg`,
            views: info.views || 0,
            ago: info.ago || '',
        };
    }
    try {
        const out = await youtubedl(`https://www.youtube.com/watch?v=${videoId}`, {
            dumpSingleJson: true, noWarnings: true, quiet: true,
            ...ytDlpCookieFlags(),
        }, { timeout: 60000, killSignal: 'SIGKILL' });
        if (out?.title) {
            const seconds = out.duration || 0;
            const thumbs = (out.thumbnails || []).filter((t) => t?.url);
            return {
                videoId,
                url: `https://youtu.be/${videoId}`,
                title: out.title,
                author: { name: out.uploader || out.channel || 'YouTube' },
                duration: { seconds, timestamp: fmtDuration(seconds) },
                thumbnail: thumbs[thumbs.length - 1]?.url || `https://img.youtube.com/vi/${videoId}/maxresdefault.jpg`,
                views: out.view_count || 0,
                ago: '',
            };
        }
    } catch (e) {
        console.log('❌ Info del video por yt-dlp (respaldo) falló:', e.message);
    }
    throw new Error('No se pudo obtener información del video');
}

async function getMediaBufferViaYtDlp(videoId, want) {
    const url = `https://www.youtube.com/watch?v=${videoId}`;
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ytdlp-'));
    try {
        const cookieFlags = ytDlpCookieFlags();
        const output = path.join(dir, `${want}.%(ext)s`);
        if (want === 'audio') {
            await youtubedl(url, {
                format: 'bestaudio[ext=m4a]/bestaudio',
                output,
                noPlaylist: true, noWarnings: true, quiet: true,
                ...cookieFlags,
            }, { timeout: 180000, killSignal: 'SIGKILL' });
        } else {
            await youtubedl(url, {
                format: 'bestvideo[height<=720][ext=mp4]+bestaudio[ext=m4a]/best[height<=720][ext=mp4]/best[height<=720]',
                output,
                noPlaylist: true, noWarnings: true, quiet: true,
                ...cookieFlags,
            }, { timeout: 180000, killSignal: 'SIGKILL' });
        }
        const file = fs.readdirSync(dir).map((f) => path.join(dir, f)).find((f) => fs.statSync(f).isFile());
        if (!file) throw new Error('yt-dlp no dejó archivo');
        const ext = path.extname(file).slice(1).toLowerCase();
        const buffer = fs.readFileSync(file);
        const maxBytes = want === 'audio' ? MAX_AUDIO_BYTES : MAX_VIDEO_BYTES;
        if (!buffer.length) throw new Error('Descarga vacía (yt-dlp)');
        if (buffer.length > maxBytes) throw new Error(`Archivo demasiado grande (>${Math.round(maxBytes / 1048576)} MB)`);
        if (want === 'audio') {
            const mimeType = ext === 'm4a' ? 'audio/mp4' : ext === 'webm' ? 'audio/webm' : ext === 'mp3' ? 'audio/mpeg' : `audio/${ext}`;
            return { buffer, mimeType, ext };
        }
        if (ext !== 'mp4') throw new Error(`yt-dlp devolvió .${ext}, se esperaba mp4`);
        return { buffer: await remuxMp4(buffer), mimeType: 'video/mp4' };
    } finally {
        try { fs.rmSync(dir, { recursive: true, force: true }); } catch {}
    }
}

// Caché de audios: si piden la misma canción otra vez, sale al instante
const audioCache = new Map();

export async function getAudioBuffer(videoId) {
    const guardado = audioCache.get(videoId);
    if (guardado && guardado.expira > Date.now()) return guardado;
    audioCache.delete(videoId);

    let resultado;
    try {
        // Las rápidas en paralelo, gana la primera que responda
        resultado = await Promise.any([
            getMediaBufferViaYtdownloaderTech(videoId, 'audio'),
            getMediaBufferViaAbDownloader(videoId, 'audio'),
            ...(process.env.YT_PROXY_KEY ? [getMediaBufferViaVercel(videoId, 'audio')] : [])
        ]);
    } catch {
        try {
            resultado = await getMediaBufferViaInvidious(videoId, 'audio');
        } catch (e) {
            console.log('❌ Invidious (audio) falló, yt-dlp:', e.message);
            try {
                resultado = await getMediaBufferViaYtDlp(videoId, 'audio');
            } catch (e2) {
                console.log('❌ yt-dlp (audio) falló, ytdl-core:', e2.message);
                resultado = await getMediaBufferViaYtdl(videoId, 'audio');
            }
        }
    }

    audioCache.set(videoId, { ...resultado, expira: Date.now() + 30 * 60 * 1000 });
    if (audioCache.size > 30) audioCache.delete(audioCache.keys().next().value);
    return resultado;
}

export async function getVideoBuffer(videoId) {
    try {
        return await getMediaBufferViaYtdownloaderTech(videoId, 'video');
    } catch (e) {
        console.log('❌ ytdownloader.tech (video) falló, 2ª opción Vercel:', e.message);
        try {
            return await getMediaBufferViaVercel(videoId, 'video');
        } catch (e2) {
            console.log('❌ Vercel (video) falló, 3ª opción Invidious:', e2.message);
            try {
                return await getMediaBufferViaInvidious(videoId, 'video');
            } catch (e3) {
                console.log('❌ Invidious (video) falló, 4ª opción ab-downloader:', e3.message);
                try {
                    const { buffer } = await getMediaBufferViaAbDownloader(videoId, 'video');
                    return { buffer: await remuxMp4(buffer), mimeType: 'video/mp4' };
                } catch (e4) {
                    console.log('❌ ab-downloader (video) falló, 5ª opción yt-dlp:', e4.message);
                    try {
                        return await getMediaBufferViaYtDlp(videoId, 'video');
                    } catch (e5) {
                        console.log('❌ yt-dlp (video) falló, 6ª y última opción ytdl-core:', e5.message);
                        return getMediaBufferViaYtdl(videoId, 'video');
                    }
                }
            }
        }
    }
}

export async function tagAudioMp3(buffer, mimeType, meta = {}) {
    try {
        if (!Buffer.isBuffer(buffer) || !buffer.length) return buffer;
        const isMp3 = (mimeType || '').includes('mpeg')
            || buffer.subarray(0, 3).toString() === 'ID3'
            || (buffer[0] === 0xFF && (buffer[1] & 0xE0) === 0xE0);
        if (!isMp3) return buffer;
        if (!meta.title && !meta.artist) return buffer;
        let cover = null;
        if (meta.thumbnail) {
            try {
                const res = await fetch(meta.thumbnail, { headers: { 'user-agent': 'Mozilla/5.0' } });
                if (res.ok) cover = Buffer.from(await res.arrayBuffer());
            } catch {}
        }
        const tags = {
            title: meta.title || undefined,
            artist: meta.artist || undefined,
            album: meta.album || 'YouTube Audio',
            year: String(new Date().getFullYear()),
            comment: {
                language: 'spa',
                text: `Descarga de YouTube${meta.url ? ': ' + meta.url : ''}`,
            },
        };
        if (cover) tags.APIC = cover;
        const tagged = NodeID3.write(tags, buffer);
        return tagged || buffer;
    } catch {
        return buffer;
    }
}