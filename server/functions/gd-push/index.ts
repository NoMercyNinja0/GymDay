// GymDay: sends the notifications from clubs (server update v1.27) to Google (FCM, for Android) and Apple (APNs, for iPhone).
// A Supabase Edge Function. It takes nothing from whoever calls it: a call only says "send what is due". It is called by the app of a person who has just written
// something (so that it goes out at once), and, once this is switched on, by the database's clock every minute for what had to wait (the night, the ten minutes).
// What is to be sent and to which phones comes from gd_push_take; it goes back to gd_push_done which phones are gone and what is to be tried again.
//
// Secrets (Edge Functions → Secrets), typed in by whoever runs the server, and never written to the log:
//   GD_FCM          the service account of the Firebase project, the whole JSON file as text
//   GD_APNS_KEY     Apple's push key: the text of the .p8 file      GD_APNS_KID  its 10-letter id      GD_APNS_TEAM  the team's id
//   GD_APNS_TOPIC   the iPhone app's bundle id                      GD_APNS_HOST optional: api.sandbox.push.apple.com for a build run from Xcode
// Without the keys of one of the two, that one is left out and the other still goes.

const CORS: Record<string, string> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info, x-gd-secret',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
type Env = (k: string) => string | undefined;
type Fetch = (url: string, init?: RequestInit) => Promise<Response>;
type Row = { id: number; to: string; os: string; kind: string; title: string; body: string; go: string; tag: string };
const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { ...CORS, 'Content-Type': 'application/json' } });

const b64u = (b: ArrayBuffer | Uint8Array) => { const u = b instanceof Uint8Array ? b : new Uint8Array(b); let s = ''; for (let i = 0; i < u.length; i++) s += String.fromCharCode(u[i]); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
const text = (s: string) => new TextEncoder().encode(s);
const pem = (s: string) => { const t = String(s || '').replace(/\\n/g, '\n').replace(/-----[^-]+-----/g, '').replace(/\s+/g, ''); const d = atob(t), u = new Uint8Array(d.length); for (let i = 0; i < d.length; i++) u[i] = d.charCodeAt(i); return u; };
/** A signed ticket (JWT). alg: RS256 for Google, ES256 for Apple. */
export async function jwt(alg: 'RS256' | 'ES256', head: Record<string, unknown>, claims: Record<string, unknown>, key: string): Promise<string> {
  const imp = alg === 'RS256' ? { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' } : { name: 'ECDSA', namedCurve: 'P-256' };
  const k = await crypto.subtle.importKey('pkcs8', pem(key), imp, false, ['sign']);
  const body = `${b64u(text(JSON.stringify({ alg, typ: 'JWT', ...head })))}.${b64u(text(JSON.stringify(claims)))}`;
  const sig = await crypto.subtle.sign(alg === 'RS256' ? 'RSASSA-PKCS1-v1_5' : { name: 'ECDSA', hash: 'SHA-256' }, k, text(body));
  return `${body}.${b64u(sig)}`;
}

// the tickets are good for an hour; one is used until ten minutes before its end
let goog: { t: string; until: number; who: string } | null = null, apple: { t: string; until: number; who: string } | null = null;
export const forget = () => { goog = null; apple = null; };
async function googleTicket(sa: { client_email: string; private_key: string; token_uri?: string }, f: Fetch): Promise<string> {
  const now = Math.floor(Date.now() / 1000); if (goog && goog.who === sa.client_email && goog.until > now) return goog.t;
  const uri = 'https://oauth2.googleapis.com/token', a = await jwt('RS256', {}, { iss: sa.client_email, scope: 'https://www.googleapis.com/auth/firebase.messaging', aud: uri, iat: now, exp: now + 3600 }, sa.private_key);
  const r = await f(uri, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: `grant_type=${encodeURIComponent('urn:ietf:params:oauth:grant-type:jwt-bearer')}&assertion=${a}` });
  const j = await r.json().catch(() => null) as { access_token?: string; expires_in?: number } | null; if (!r.ok || !j || !j.access_token) throw new Error('google ticket ' + r.status);
  goog = { t: j.access_token, until: now + Math.max(60, (j.expires_in || 3600) - 600), who: sa.client_email }; return goog.t;
}
async function appleTicket(kid: string, team: string, key: string): Promise<string> {
  const now = Math.floor(Date.now() / 1000); if (apple && apple.who === kid && apple.until > now) return apple.t;
  apple = { t: await jwt('ES256', { kid }, { iss: team, iat: now }, key), until: now + 3000, who: kid }; return apple.t;
}

type Sent = 'ok' | 'dead' | 'again' | 'no';
// Android gets data only: GymDay itself shows it (Push.java), so that nothing pops up over the app when it is open, and a tap leads to the right place
async function android(r: Row, project: string, ticket: string, f: Fetch): Promise<Sent> {
  const m = { message: { token: r.to, data: { title: r.title, body: r.body, go: r.go, tag: r.tag, kind: r.kind }, android: { priority: 'HIGH', ttl: r.kind === 'workin' ? '1800s' : '86400s', collapse_key: r.kind === 'chat' ? 'chat' : undefined } } };
  const x = await f(`https://fcm.googleapis.com/v1/projects/${encodeURIComponent(project)}/messages:send`, { method: 'POST', headers: { Authorization: 'Bearer ' + ticket, 'Content-Type': 'application/json' }, body: JSON.stringify(m) });
  if (x.ok) { await x.body?.cancel().catch(() => { }); return 'ok'; }
  const j = await x.json().catch(() => null) as { error?: { status?: string; details?: { errorCode?: string }[] } } | null, code = (j?.error?.details || []).map(d => d.errorCode).find(Boolean) || j?.error?.status || '';
  if (x.status === 404 || code === 'UNREGISTERED' || code === 'SENDER_ID_MISMATCH') return 'dead'; if (x.status === 401) goog = null; return x.status === 401 || x.status === 429 || x.status >= 500 ? 'again' : 'no';
}
async function iphone(r: Row, topic: string, host: string, ticket: string, f: Fetch): Promise<Sent> {
  const m = { aps: { alert: { title: r.title, body: r.body }, sound: 'default', 'thread-id': r.kind === 'chat' ? r.tag : 'gymday', 'interruption-level': r.kind === 'workin' ? 'time-sensitive' : 'active' }, go: r.go, kind: r.kind };
  const x = await f(`https://${host}/3/device/${encodeURIComponent(r.to)}`, { method: 'POST', headers: { authorization: 'bearer ' + ticket, 'apns-topic': topic, 'apns-push-type': 'alert', 'apns-priority': '10', 'apns-expiration': String(Math.floor(Date.now() / 1000) + (r.kind === 'workin' ? 1800 : 86400)), 'apns-collapse-id': r.tag.slice(0, 64) }, body: JSON.stringify(m) });
  if (x.ok) { await x.body?.cancel().catch(() => { }); return 'ok'; }
  const j = await x.json().catch(() => null) as { reason?: string } | null, why = j?.reason || '';
  if (x.status === 410 || why === 'BadDeviceToken' || why === 'Unregistered' || why === 'DeviceTokenNotForTopic') return 'dead'; if (x.status === 403) apple = null; return x.status === 403 || x.status === 429 || x.status >= 500 ? 'again' : 'no';
}

export async function handler(req: Request, env: Env, f: Fetch): Promise<Response> {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  if (req.method !== 'POST') return json(405, { message: 'POST only' });
  const base = String(env('SUPABASE_URL') || '').replace(/\/+$/, ''), svc = String(env('SUPABASE_SERVICE_ROLE_KEY') || '').trim(); if (!base || !svc) return json(500, { message: 'not set up' });
  const db = (path: string, body?: unknown) => f(`${base}/rest/v1/${path}`, { method: body === undefined ? 'GET' : 'POST', headers: { apikey: svc, Authorization: 'Bearer ' + svc, 'Content-Type': 'application/json' }, body: body === undefined ? undefined : JSON.stringify(body) });
  // the switch first: while it is off nothing else happens
  const c = await db('gd_push_cfg?id=eq.1&select=is_on,secret').then(r => (r.ok ? r.json() : [])).catch(() => []) as { is_on: boolean; secret: string }[], cfg = c && c[0]; if (!cfg || !cfg.is_on) return json(200, { on: false });
  // the clock, or somebody who is signed in
  const sec = req.headers.get('x-gd-secret') || ''; let ok = sec.length >= 32 && sec === cfg.secret;
  if (!ok) { const a = req.headers.get('authorization') || ''; if (/^Bearer .{20,}/.test(a)) { const u = await f(`${base}/auth/v1/user`, { headers: { apikey: req.headers.get('apikey') || String(env('SUPABASE_ANON_KEY') || ''), Authorization: a } }).catch(() => null); if (u) { ok = u.ok; await u.body?.cancel().catch(() => { }); } } }
  if (!ok) return json(401, { message: 'Sign in first.' });

  let sa: { client_email: string; private_key: string; project_id: string } | null = null; try { const s = JSON.parse(String(env('GD_FCM') || 'null')); if (s && s.client_email && s.private_key && s.project_id) sa = s; } catch (_e) { /* not a service account */ }
  const ak = String(env('GD_APNS_KEY') || ''), kid = String(env('GD_APNS_KID') || ''), team = String(env('GD_APNS_TEAM') || ''), topic = String(env('GD_APNS_TOPIC') || ''), host = /^api(\.sandbox)?\.push\.apple\.com$/.test(String(env('GD_APNS_HOST') || '')) ? String(env('GD_APNS_HOST')) : 'api.push.apple.com', ios = !!(ak && kid && team && topic);
  const n = { sent: 0, dead: 0, again: 0, left: 0 };
  for (let round = 0; round < 4; round++) {
    const L = await db('rpc/gd_push_take', { p_max: 50 }).then(r => (r.ok ? r.json() : [])).catch(() => []) as Row[]; if (!Array.isArray(L) || !L.length) break;
    const dead = new Set<string>(), again = new Set<number>(), there = new Set<number>(); let gt = '', at = '';
    if (sa && L.some(r => r.os === 'android')) try { gt = await googleTicket(sa, f); } catch (e) { console.warn('gd-push: ' + (e as Error).message); }
    if (ios && L.some(r => r.os === 'ios')) try { at = await appleTicket(kid, team, ak); } catch (_e) { console.warn('gd-push: the Apple key could not be used'); }
    await Promise.all(L.map(async r => {
      let s: Sent = 'no'; const mine = r.os === 'android' ? !!sa : ios, t = r.os === 'android' ? gt : at;
      if (!mine) { n.left++; return; } if (!t) s = 'again'; else try { s = r.os === 'android' ? await android(r, sa!.project_id, t, f) : await iphone(r, topic, host, t, f); } catch (_e) { s = 'again'; }
      if (s === 'ok') { n.sent++; there.add(r.id); } else if (s === 'dead') { n.dead++; dead.add(r.to); } else if (s === 'again') { n.again++; again.add(r.id); } else n.left++;
    }));
    // a message that reached one phone of a person is not sent again because another phone of theirs could not be reached
    const more = [...again].filter(id => !there.has(id));
    if (dead.size || more.length) await db('rpc/gd_push_done', { p_dead: [...dead], p_again: more }).then(r => r.body?.cancel()).catch(() => { });
    if (L.length < 50) break;
  }
  return json(200, { on: true, ...n });
}

// @ts-ignore: Deno is the runtime Supabase gives Edge Functions
if (typeof Deno !== 'undefined') Deno.serve((req: Request) => handler(req, (k: string) => Deno.env.get(k), fetch));
