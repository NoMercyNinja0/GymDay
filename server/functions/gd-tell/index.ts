// GymDay 1.79 (29): an email to GymDay when something was reported, so that somebody looks at it the same day. A Supabase Edge Function. It takes nothing from
// whoever calls it: a call (from the app of the person who has just sent a report) only says "see whether a report waits". Which ones wait comes from
// gd_report_mail_take (server update v1.29), which also sees to it that each report is written about once and that there are at most 30 emails a day.
// The email says how many wait, what kind they are and the reason chosen: no names, and nothing of what was reported.
//
// Secrets (Edge Functions → Secrets), never written to the log:
//   GD_MAIL_USER   the Gmail address the sign-in codes come from       GD_MAIL_PASS   that address's app password (16 letters)
//   GD_MAIL_TO     optional: where the email goes; without it, to GD_MAIL_USER itself
// Without them nothing is sent, and the reports still show in the app (Today, and Settings → Account → Reports).

const CORS: Record<string, string> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
type Env = (k: string) => string | undefined;
type Fetch = (url: string, init?: RequestInit) => Promise<Response>;
export type Conn = { read(p: Uint8Array): Promise<number | null>; write(p: Uint8Array): Promise<number>; close(): void };
type Row = { id: string; kind: string; reason: string };
const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { ...CORS, 'Content-Type': 'application/json' } });
const KIND: Record<string, string> = { message: 'a chat message', comment: 'a comment', user: 'a person', club: 'a club', ai: 'an AI answer', meal: 'a shared meal', post: 'a workout post' };
const ADDR = /^[A-Za-z0-9._%+-]{1,64}@[A-Za-z0-9.-]{1,120}\.[A-Za-z]{2,20}$/;

export function words(L: Row[]): { subject: string; body: string } {
  const n = L.length, one = n === 1, line = (r: Row) => `- ${KIND[r.kind] || 'something'}: ${String(r.reason || '').replace(/[^\x20-\x7e]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 40) || 'no reason given'}`;
  return {
    subject: one ? 'GymDay: a report is waiting' : `GymDay: ${n} reports are waiting`,
    body: [one ? 'Someone reported something in GymDay:' : 'Things were reported in GymDay:', '', ...L.slice(0, 20).map(line), ...(n > 20 ? [`and ${n - 20} more`] : []), '',
      'Open GymDay, then Settings, Account, Reports, to see it and decide. Please do it today.',
      'What two people reported, or one person as sexual or violent, is out of sight for the others until you have looked at it.', '',
      'This email has no names in it on purpose.'].join('\r\n'),
  };
}
/** One plain email through an open connection (SMTP over TLS). Whatever goes wrong is said without the password or an address. */
export async function mail(c: Conn, user: string, pass: string, to: string, m: { subject: string; body: string }, id: string): Promise<void> {
  const dec = new TextDecoder(), enc = new TextEncoder(); let buf = '';
  const answer = async (): Promise<number> => {
    for (;;) {
      const x = /^(?:\d{3}-[^\n]*\n)*(\d{3})(?: [^\n]*)?\r?\n/.exec(buf); if (x) { buf = buf.slice(x[0].length); return +x[1]; }
      const b = new Uint8Array(4096), n = await c.read(b); if (n === null) throw new Error('closed'); buf += dec.decode(b.subarray(0, n), { stream: true }); if (buf.length > 60000) throw new Error('too long');
    }
  };
  const say = async (s: string, want: number, what: string) => { let d = enc.encode(s + '\r\n'); while (d.length) d = d.subarray(await c.write(d)); const k = await answer(); if (k !== want) throw new Error(`${k} after ${what}`); };
  try {
    const k = await answer(); if (k !== 220) throw new Error(`${k} at the start`);
    await say('EHLO gymday.app', 250, 'hello'); await say('AUTH PLAIN ' + btoa('\0' + user + '\0' + pass), 235, 'signing in');
    await say(`MAIL FROM:<${user}>`, 250, 'from'); await say(`RCPT TO:<${to}>`, 250, 'to'); await say('DATA', 354, 'data');
    const text = m.body.split('\r\n').map(l => (l.startsWith('.') ? '.' + l : l)).join('\r\n');
    await say([`From: GymDay <${user}>`, `To: <${to}>`, `Subject: ${m.subject}`, `Date: ${new Date().toUTCString().replace('GMT', '+0000')}`, `Message-ID: <${id}@gymday>`, 'MIME-Version: 1.0', 'Content-Type: text/plain; charset=utf-8', '', text, '.'].join('\r\n'), 250, 'the email');
    await say('QUIT', 221, 'goodbye').catch(() => { });
  } finally { try { c.close(); } catch (_e) { /* closed already */ } }
}

export async function handler(req: Request, env: Env, f: Fetch, open: () => Promise<Conn>): Promise<Response> {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  if (req.method !== 'POST') return json(405, { message: 'POST only' });
  const base = String(env('SUPABASE_URL') || '').replace(/\/+$/, ''), svc = String(env('SUPABASE_SERVICE_ROLE_KEY') || '').trim(); if (!base || !svc) return json(500, { message: 'not set up' });
  const user = String(env('GD_MAIL_USER') || '').trim(), pass = String(env('GD_MAIL_PASS') || '').replace(/\s+/g, ''), to = String(env('GD_MAIL_TO') || '').trim() || user; if (!ADDR.test(user) || !ADDR.test(to) || pass.length < 8) return json(200, { on: false });
  const a = req.headers.get('authorization') || ''; let ok = false;          // somebody who is signed in
  if (/^Bearer .{20,}/.test(a)) { const u = await f(`${base}/auth/v1/user`, { headers: { apikey: req.headers.get('apikey') || String(env('SUPABASE_ANON_KEY') || ''), Authorization: a } }).catch(() => null); if (u) { ok = u.ok; await u.body?.cancel().catch(() => { }); } }
  if (!ok) return json(401, { message: 'Sign in first.' });
  const db = (path: string, body: unknown) => f(`${base}/rest/v1/${path}`, { method: 'POST', headers: { apikey: svc, Authorization: 'Bearer ' + svc, 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  const L = await db('rpc/gd_report_mail_take', {}).then(r => (r.ok ? r.json() : [])).catch(() => []) as Row[]; if (!Array.isArray(L) || !L.length) return json(200, { on: true, sent: 0 });
  let t: ReturnType<typeof setTimeout> | undefined, conn: Conn | null = null;
  try {
    await Promise.race([(async () => { conn = await open(); await mail(conn, user, pass, to, words(L), L[0].id); })(), new Promise((_r, no) => { t = setTimeout(() => no(new Error('no answer in time')), 15000); })]);
    return json(200, { on: true, sent: L.length });
  } catch (e) {
    try { if (conn) (conn as Conn).close(); } catch (_e) { /* closed already */ } console.warn('gd-tell: ' + (e as Error).message);
    await db('rpc/gd_report_mail_back', { p_ids: L.map(r => r.id) }).then(r => r.body?.cancel()).catch(() => { }); return json(200, { on: true, sent: 0 });          // tried again at the next report
  } finally { clearTimeout(t); }
}

// @ts-ignore: Deno is the runtime Supabase gives Edge Functions
if (typeof Deno !== 'undefined') Deno.serve((req: Request) => handler(req, (k: string) => Deno.env.get(k), fetch, () => Deno.connectTls({ hostname: 'smtp.gmail.com', port: 465 })));
