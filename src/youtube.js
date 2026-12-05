import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { trackFromUrl } from './player.js';
const run = promisify(execFile);
let busy = false;
export async function youtubeTrack(input) {
  const query = input.trim();
  if (!query || query.length > 300) throw new Error('اكتب اسم الأغنية أو رابط يوتيوب صحيح.');
  let target = `ytsearch1:${query}`;
  if (/^[a-z][a-z0-9+.-]*:/i.test(query) || query.includes('://')) {
    let url; try { url = new URL(query); } catch { throw new Error('رابط غير صالح.'); }
    const host = url.hostname.toLowerCase();
    if (url.protocol !== 'https:' || url.username || url.password || url.port || !['youtube.com','www.youtube.com','m.youtube.com','music.youtube.com','youtu.be'].includes(host)) throw new Error('يدعم روابط يوتيوب HTTPS فقط.');
    const id = host === 'youtu.be' ? url.pathname.slice(1) : url.searchParams.get('v') || (/^\/(?:shorts|live)\/([\w-]+)$/.exec(url.pathname)?.[1]);
    if (!/^[\w-]{11}$/.test(id || '')) throw new Error('أرسل رابط فيديو واحد، وليس قائمة تشغيل.');
    target = `https://www.youtube.com/watch?v=${id}`;
  }
  if (busy) throw new Error('جاري البحث عن أغنية أخرى، حاول بعد انتهائه.');
  busy = true;
  try {
    const executable = process.env.YTDLP_PATH || '.yt-venv/bin/yt-dlp';
    const { stdout } = await run(executable, ['--ignore-config','--no-playlist','--no-warnings','--skip-download','--dump-json','--format','bestaudio[protocol=https]/bestaudio[protocol=http]','--match-filter','!is_live & duration <= 900','--socket-timeout','15','--',target], {timeout:45000,maxBuffer:4*1024*1024});
    const data = JSON.parse(stdout.trim().split('\n')[0]);
    if (data.is_live || !Number.isFinite(data.duration) || data.duration > 900) throw new Error('الحد الأقصى 15 دقيقة.');
    const media = new URL(data.url);
    if (media.protocol !== 'https:' || !media.hostname.endsWith('.googlevideo.com')) throw new Error('تعذر الحصول على مصدر صوتي مباشر.');
    return trackFromUrl(media.href, String(data.title || 'YouTube').slice(0,180));
  } catch (err) {
    console.error('[youtube]', err.code || '', String(err.stderr || err.message).slice(0,500));
    if (err.code === 'ENOENT') throw new Error('yt-dlp غير مثبت على الاستضافة.');
    throw new Error('تعذر تشغيل يوتيوب. قد يكون المصدر غير متاح أو الاتصال مقيداً.');
  } finally { busy = false; }
}
