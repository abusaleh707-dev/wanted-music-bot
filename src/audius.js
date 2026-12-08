import { config } from './config.js';
import { openStream, PlayError } from './source.js';

const API = 'https://api.audius.co/v1';
const TRACK_PATH = /^\/v1\/tracks\/([a-zA-Z0-9]+)$/;
const APP_HOSTS = new Set(['audius.co', 'www.audius.co', 'app.audius.co']);

function apiHeaders() {
  return config.audiusApiKey ? { 'x-api-key': config.audiusApiKey } : {};
}

async function request(path, params = {}) {
  try {
    const response = await fetch(`${API}${path}?${new URLSearchParams(params)}`, {
      headers: { ...apiHeaders(), accept: 'application/json' },
      redirect: 'manual',
      signal: AbortSignal.timeout(8_000),
    });
    if (response.ok && path !== '/resolve') return (await response.json()).data;
    await response.body?.cancel();
    if (path === '/resolve' && response.status === 302) {
      const target = new URL(response.headers.get('location') ?? '', API);
      const id = target.origin === new URL(API).origin && TRACK_PATH.exec(target.pathname)?.[1];
      if (id) return request(`/tracks/${id}`);
    }
    if (response.status === 401 || response.status === 403) {
      throw new PlayError('Audius رفض الطلب. تأكد من إعداد مفتاح AUDIUS_API_KEY أو جرّب مقطع عام.');
    }
    if (response.status === 429) throw new PlayError('وصلنا لحد طلبات Audius. جرّب بعد شوي.');
    if (response.status === 404 || path === '/resolve' && response.status === 302) return null;
    throw new PlayError(`Audius ما قدر يكمل الطلب (HTTP ${response.status}).`);
  } catch (error) {
    if (error instanceof PlayError) throw error;
    throw new PlayError('تعذّر الاتصال بـ Audius. جرّب بعد شوي.');
  }
}

function canStream(track) {
  return /^[a-zA-Z0-9]+$/.test(track?.id ?? '') &&
    track.is_streamable === true && track.is_stream_gated === false &&
    track.is_available !== false && track.access?.stream !== false;
}

export function isAudiusUrl(url) {
  return APP_HOSTS.has(url.hostname);
}

export async function audiusTrack(query, url) {
  const result = url
    ? await request('/resolve', { url: `https://audius.co${url.pathname}` })
    : await request('/tracks/search', { query, limit: '8' });
  const track = Array.isArray(result) ? result.find(canStream) : result;
  if (!canStream(track)) {
    throw new PlayError(url ? 'الرابط ما يشير لمقطع Audius متاح للبث العام.' : 'ما لقيت مقطع متاح للبث في Audius.');
  }
  const title = [track.title, track.user?.name].filter(Boolean).join(' — ').slice(0, 150);
  return { title: title || 'Audius', source: { type: 'audius', id: track.id } };
}

export async function openAudiusStream(id, signal) {
  try {
    return await openStream(`${API}/tracks/${encodeURIComponent(id)}/stream`, signal, 0, apiHeaders());
  } catch {
    throw new PlayError('تعذّر بث مقطع Audius. ممكن يكون المقطع غير متاح الآن.');
  }
}
