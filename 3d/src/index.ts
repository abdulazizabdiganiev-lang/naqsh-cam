// Nurafshon 3D: Bazis modelini qabul qiladi va Telegram bot orqali havola beradi.
const SB = Deno.env.get("SUPABASE_URL")!;
const SRK = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const TOKEN = Deno.env.get("N3D_BOT_TOKEN") ?? "";
const VIEW = "https://abdulazizabdiganiev-lang.github.io/naqsh-cam/3d/#";
const SCRIPT_URL = "https://raw.githubusercontent.com/abdulazizabdiganiev-lang/naqsh-cam/main/3d/bazis_script.js";
const SELF = `${SB}/functions/v1/nurafshon-3d`;
const BUCKET = "n3d";
const MAX = 20 * 1024 * 1024;

type Member = { chat_id: number; name: string; key: string; is_owner: boolean; blocked: boolean };
type Model = { id: string; chat_id: number; name: string; parts: number; blocks: number };

const json = (o: unknown, status = 200) =>
  new Response(JSON.stringify(o), { status, headers: { "content-type": "application/json" } });
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

async function sha(s: string) {
  const b = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
  return [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, "0")).join("");
}
function rnd(n: number) {
  const abc = "abcdefghijkmnpqrstuvwxyz23456789";
  return [...crypto.getRandomValues(new Uint8Array(n))].map((x) => abc[x % 32]).join("");
}

async function db(path: string, method = "GET", body?: unknown) {
  const r = await fetch(`${SB}/rest/v1/${path}`, {
    method,
    headers: {
      apikey: SRK, authorization: `Bearer ${SRK}`,
      "content-type": "application/json", prefer: "return=representation",
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (!r.ok) throw new Error(`db ${r.status} ${await r.text()}`);
  const t = await r.text();
  return t ? JSON.parse(t) : [];
}

async function tg(method: string, body: unknown) {
  const r = await fetch(`https://api.telegram.org/bot${TOKEN}/${method}`, {
    method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body),
  });
  const j = await r.json();
  if (!j.ok) console.error("telegram", method, j.description);
  return j;
}
const say = (chat_id: number, text: string, kb?: unknown[][]) =>
  tg("sendMessage", {
    chat_id, text, parse_mode: "HTML", link_preview_options: { is_disabled: true },
    ...(kb ? { reply_markup: { inline_keyboard: kb } } : {}),
  });

/** Faylning birinchi qatoridagi sarlavhani o'qiydi (butun faylni ochmasdan). */
async function readHead(data: Uint8Array) {
  const gz = data[0] === 0x1f && data[1] === 0x8b;
  let stream: ReadableStream<Uint8Array> = new Blob([data]).stream();
  if (gz) stream = stream.pipeThrough(new DecompressionStream("gzip"));
  const rd = stream.getReader(), dec = new TextDecoder();
  let s = "";
  while (!s.includes("\n") && s.length < 65536) {
    const { done, value } = await rd.read();
    if (done) break;
    s += dec.decode(value, { stream: true });
  }
  rd.cancel().catch(() => {});
  const h = JSON.parse(s.slice(0, s.indexOf("\n")));
  if (h.n3d !== 1) throw new Error("format");
  return { name: String(h.name || "Model").slice(0, 120), parts: Math.trunc(+h.parts) || 0, blocks: Math.trunc(+h.blocks) || 0 };
}

async function save(member: Member, data: Uint8Array) {
  let head;
  try { head = await readHead(data); } catch { return { ok: false, error: "fayl formati noto'g'ri" }; }
  const day = new Date(Date.now() - 864e5).toISOString();
  const recent = await db(`n3d_models?chat_id=eq.${member.chat_id}&created_at=gte.${day}&select=id&limit=200`);
  if (recent.length >= 200) return { ok: false, error: "bir kunlik chegara (200 ta model) tugadi" };
  const id = rnd(20);
  const up = await fetch(`${SB}/storage/v1/object/${BUCKET}/${id}.n3d`, {
    method: "POST",
    headers: { apikey: SRK, authorization: `Bearer ${SRK}`, "content-type": "application/octet-stream", "cache-control": "max-age=3600" },
    body: data,
  });
  if (!up.ok) { console.error("storage", up.status, await up.text()); return { ok: false, error: "saqlashda xato" }; }
  await db("n3d_models", "POST", { id, chat_id: member.chat_id, ...head, bytes: data.length });
  await say(member.chat_id,
    `✅ <b>${esc(head.name)}</b>\n📦 ${head.parts} ta detal, ${head.blocks} ta blok\n🔗 ${VIEW}${id}`,
    [[{ text: "3D ko'rish", url: VIEW + id }]]);
  return { ok: true };
}

async function sendScript(m: Member) {
  const src = await fetch(SCRIPT_URL);
  if (!src.ok) return say(m.chat_id, "Skriptni olib bo'lmadi, bir ozdan keyin qayta bosing.");
  // GitHub'dagi fayl o'zgartirilgan bo'lsa, uni hech kimga bermaymiz: faqat bazada tasdiqlangan nusxa yuboriladi
  const raw = await src.text();
  const [good] = await db(`n3d_releases?kind=eq.loader&sha=eq.${await sha(raw)}&select=sha`);
  if (!good) return say(m.chat_id, "Skript tekshiruvdan o'tmadi, shuning uchun yuborilmadi. 5 daqiqadan keyin qayta urinib ko'ring.");
  const js = raw.replace("__URL__", SELF).replace("__KEY__", m.key);
  const f = new FormData();
  f.set("chat_id", String(m.chat_id));
  f.set("parse_mode", "HTML");
  f.set("caption",
    "Bazis skripti tayyor.\n\n1. Faylni kompyuterga saqlang.\n2. Bazis'da modelni oching.\n3. Skriptlar bo'limidan shu faylni ishga tushiring.\n\nModel o'zi shu yerga tushadi.\n⚠️ Fayl ichida sizning kalitingiz bor, uni boshqalarga bermang.");
  f.set("document", new File([js], "Nurafshon_3D.js", { type: "text/javascript" }));
  const r = await fetch(`https://api.telegram.org/bot${TOKEN}/sendDocument`, { method: "POST", body: f });
  if (!r.ok) console.error("sendDocument", await r.text());
}

async function list(m: Member) {
  const rows: Model[] = await db(`n3d_models?chat_id=eq.${m.chat_id}&order=created_at.desc&limit=15`);
  if (!rows.length) return say(m.chat_id, "Hali model yo'q. Bazis'dan skript orqali yuboring.");
  return say(m.chat_id, "Oxirgi modellar:", rows.map((r) => [
    { text: r.name, url: VIEW + r.id }, { text: "🗑", callback_data: "d:" + r.id },
  ]));
}

const MENU = [[{ text: "📄 Bazis skriptini olish", callback_data: "script" }], [{ text: "🗂 Modellarim", callback_data: "list" }]];

/** Bazaga qo'lda kiritilgan, hali imzolanmagan versiyalarni imzolaydi. Maxfiy kalit bazadan tashqariga chiqmaydi. */
async function signReleases() {
  const alg = { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" };
  const b64 = (b: ArrayBuffer) => btoa(String.fromCharCode(...new Uint8Array(b)));
  let [k] = await db("n3d_keys?id=eq.1");
  if (!k) {
    const p = await crypto.subtle.generateKey({ ...alg, modulusLength: 3072, publicExponent: new Uint8Array([1, 0, 1]) }, true, ["sign", "verify"]) as CryptoKeyPair;
    [k] = await db("n3d_keys", "POST", { id: 1, priv: b64(await crypto.subtle.exportKey("pkcs8", p.privateKey)), pub: b64(await crypto.subtle.exportKey("spki", p.publicKey)) });
  }
  const rows = await db("n3d_releases?kind=eq.core&sig=is.null&limit=5");
  if (!rows.length) return;
  const key = await crypto.subtle.importKey("pkcs8", Uint8Array.from(atob(k.priv), (c) => c.charCodeAt(0)), alg, false, ["sign"]);
  for (const r of rows) {
    const s = await crypto.subtle.sign(alg.name, key, new TextEncoder().encode(`N3DSIGN1\ncore\n${r.version}\n${r.sha}`));
    await db(`n3d_releases?sha=eq.${r.sha}&kind=eq.core`, "PATCH", { sig: b64(s) });
  }
}

/** Begona odam kirsa, egasiga bir marta so'rov boradi. */
async function ask(from: { id: number; first_name?: string; username?: string }) {
  const [row] = await db(`n3d_members?chat_id=eq.${from.id}`);
  if (row) return say(from.id, "Sizning ruxsatingiz to'xtatilgan. Bot egasiga murojaat qiling.");
  const name = String(from.first_name ?? "").slice(0, 60) + (from.username ? ` @${from.username}` : "");
  const all: { chat_id: number }[] = await db("n3d_requests?select=chat_id&limit=51");
  if (!all.some((r) => r.chat_id === from.id)) {
    if (all.length > 50) return say(from.id, "Hozir so'rovlar ko'p, keyinroq urinib ko'ring.");
    await db("n3d_requests", "POST", { chat_id: from.id, name });
    const [own]: Member[] = await db("n3d_members?is_owner=is.true&limit=1");
    if (own) await say(own.chat_id, `👤 <b>${esc(name)}</b> botdan foydalanishga ruxsat so'rayapti.\nID: <code>${from.id}</code>`,
      [[{ text: "✅ Ruxsat berish", callback_data: "a:" + from.id }, { text: "✖️ Rad etish", callback_data: "n:" + from.id }]]);
  }
  return say(from.id, "So'rovingiz bot egasiga yuborildi. Ruxsat berilsa, shu yerga xabar keladi.");
}

async function allow(own: Member, id: string) {
  const [req] = await db(`n3d_requests?chat_id=eq.${id}`);
  const [had]: Member[] = await db(`n3d_members?chat_id=eq.${id}`);
  if (had) await db(`n3d_members?chat_id=eq.${id}`, "PATCH", { blocked: false });
  else await db("n3d_members", "POST", { chat_id: +id, name: req?.name ?? "", key: rnd(32), is_owner: false });
  await db(`n3d_requests?chat_id=eq.${id}`, "DELETE");
  await say(+id, "✅ Sizga ruxsat berildi.\nAvval Bazis skriptini oling: u faqat sizniki, boshqalarga bermang.", MENU);
  return say(own.chat_id, `Ruxsat berildi: ${esc(had?.name || req?.name || id)}`);
}

async function people(own: Member) {
  const rows: Member[] = await db("n3d_members?is_owner=is.false&order=created_at.desc&limit=50");
  if (!rows.length) return say(own.chat_id, "Hali boshqa odam yo'q. Kimdir botda /start bossa, sizga so'rov keladi.");
  return say(own.chat_id, "Botdan foydalanuvchilar. To'xtatish yoki qaytarish uchun ustiga bosing:",
    rows.map((r) => [{ text: `${r.blocked ? "⛔️" : "✅"} ${r.name || r.chat_id}`, callback_data: (r.blocked ? "a:" : "b:") + r.chat_id }]));
}

async function enter(from: { id: number; first_name?: string }): Promise<Member | null> {
  const [m] = await db(`n3d_members?chat_id=eq.${from.id}`);
  if (m) return m.blocked ? null : m;
  const any = await db("n3d_members?select=chat_id&limit=1");
  if (any.length) return null;
  // Botni birinchi ochgan odam egasi bo'ladi (bazada bitta ega cheklovi bor)
  const [o] = await db("n3d_members", "POST", { chat_id: from.id, name: from.first_name ?? "", key: rnd(32), is_owner: true });
  return o;
}

// deno-lint-ignore no-explicit-any
async function update(u: any) {
  const cb = u.callback_query, msg = u.message;
  const from = cb?.from ?? msg?.from;
  const chat = cb?.message?.chat ?? msg?.chat;
  if (!from || chat?.type !== "private") return;
  const m = await enter(from);
  if (cb) await tg("answerCallbackQuery", { callback_query_id: cb.id });
  if (!m) return ask(from);
  if (cb) {
    const d = String(cb.data ?? "");
    if (d === "script") return sendScript(m);
    if (d === "list") return list(m);
    if (d === "newkey") {
      const [n]: Member[] = await db(`n3d_members?chat_id=eq.${m.chat_id}`, "PATCH", { key: rnd(32) });
      return sendScript(n);
    }
    const [op, id] = d.split(":");
    if (m.is_owner && /^[abcn]$/.test(op) && /^\d{4,15}$/.test(id ?? "") && +id !== m.chat_id) {
      if (op === "a") return allow(m, id);
      if (op === "n") {
        await db(`n3d_requests?chat_id=eq.${id}`, "DELETE");
        return say(m.chat_id, "Rad etildi.");
      }
      const [who]: Member[] = await db(`n3d_members?chat_id=eq.${id}`);
      if (!who) return say(m.chat_id, "Bunday odam yo'q.");
      const nm = esc(who.name || id);
      if (op === "b") return say(m.chat_id, `<b>${nm}</b> to'xtatilsinmi? U botga model yubora olmaydi, eski havolalari ishlayveradi.`, [[{ text: "Ha, to'xtatish", callback_data: "c:" + id }]]);
      await db(`n3d_members?chat_id=eq.${id}`, "PATCH", { blocked: true });
      return say(m.chat_id, `To'xtatildi: ${nm}. Qaytarish: /odamlar`);
    }
    if (!/^[a-z0-9]{20}$/.test(id ?? "")) return;
    const [row]: Model[] = await db(`n3d_models?id=eq.${id}&chat_id=eq.${m.chat_id}`);
    if (!row) return say(m.chat_id, "Bu model allaqachon o'chirilgan.");
    if (op === "d") {
      return say(m.chat_id, `<b>${esc(row.name)}</b> o'chirilsinmi? Havolasi ham ishlamay qoladi.`,
        [[{ text: "Ha, o'chirish", callback_data: "y:" + id }]]);
    }
    if (op === "y") {
      const r = await fetch(`${SB}/storage/v1/object/${BUCKET}/${id}.n3d`, { method: "DELETE", headers: { apikey: SRK, authorization: `Bearer ${SRK}` } });
      if (!r.ok) return say(m.chat_id, "O'chirib bo'lmadi, keyinroq urinib ko'ring.");
      await db(`n3d_models?id=eq.${id}`, "DELETE");
      return say(m.chat_id, `O'chirildi: ${esc(row.name)}`);
    }
    return;
  }
  const doc = msg.document;
  if (doc) {
    if (!/\.n3d$/i.test(doc.file_name ?? "")) return say(m.chat_id, "Menga .n3d fayl kerak. Uni Bazis'dagi skript tayyorlaydi.", MENU);
    if (doc.file_size > MAX) return say(m.chat_id, "Fayl 20 MB dan katta, modelni bo'lib yuboring.");
    const g = await tg("getFile", { file_id: doc.file_id });
    if (!g.ok) return say(m.chat_id, "Faylni olib bo'lmadi, qayta yuboring.");
    const r = await fetch(`https://api.telegram.org/file/bot${TOKEN}/${g.result.file_path}`);
    const s = await save(m, new Uint8Array(await r.arrayBuffer()));
    if (!s.ok) await say(m.chat_id, "Qabul qilinmadi: " + s.error);
    return;
  }
  const [cmd, arg] = String(msg.text ?? "").trim().split(/\s+/);
  if (cmd === "/skript") return sendScript(m);
  if (cmd === "/modellar") return list(m);
  if (cmd === "/yangikalit") {
    return say(m.chat_id, "Kalit almashtirilsinmi? Eski skript fayli ishlamay qoladi, yangisini kompyuterga qo'yasiz.",
      [[{ text: "Ha, almashtirish", callback_data: "newkey" }]]);
  }
  if (cmd === "/ruxsat" && m.is_owner) {
    if (!/^\d{4,15}$/.test(arg ?? "")) return say(m.chat_id, "Shunday yozing: /ruxsat 123456789");
    return allow(m, arg);
  }
  if (cmd === "/odamlar" && m.is_owner) return people(m);
  return say(m.chat_id, "Bazis modellarini brauzerda 3D ko'rish boti.\nAvval skriptni oling va Bazis'da ishga tushiring.", MENU);
}

Deno.serve(async (req) => {
  const q = new URL(req.url).searchParams;
  try {
    if (!TOKEN) return json({ ok: false, error: "bot hali ulanmagan" }, 503);
    const hook = await sha("n3d-hook:" + TOKEN);

    // Har doim bir xil manzilni o'rnatadi, shuning uchun qayta chaqirish zararsiz
    if (req.method === "GET" && q.has("setup")) {
      const r = await tg("setWebhook", { url: SELF, secret_token: hook, allowed_updates: ["message", "callback_query"] });
      const base = [
        { command: "start", description: "Boshlash" },
        { command: "skript", description: "Bazis skriptini olish" },
        { command: "modellar", description: "Modellarim" },
        { command: "yangikalit", description: "Kalitni almashtirish" },
      ];
      await tg("setMyCommands", { commands: base });
      const [own]: Member[] = await db("n3d_members?is_owner=is.true&limit=1");
      if (own) await tg("setMyCommands", { commands: [...base, { command: "odamlar", description: "Foydalanuvchilar" }], scope: { type: "chat", chat_id: own.chat_id } });
      return json({ ok: r.ok });
    }
    if (req.method === "GET" && q.has("sign")) { await signReleases(); return json({ ok: true }); }
    if (req.method !== "POST") return json({ ok: true });

    if (q.has("upload")) {
      const key = req.headers.get("x-key") ?? "";
      const [m] = /^[a-z0-9]{32}$/.test(key) ? await db(`n3d_members?key=eq.${key}&blocked=is.false`) : [];
      if (!m) return json({ ok: false, error: "kalit noto'g'ri, botdan yangi skript oling" }, 401);
      if (+(req.headers.get("content-length") ?? 0) > MAX) return json({ ok: false, error: "fayl juda katta" }, 413);
      const data = new Uint8Array(await req.arrayBuffer());
      if (data.length > MAX) return json({ ok: false, error: "fayl juda katta" }, 413);
      return json(await save(m, data));
    }
    if (req.headers.get("x-telegram-bot-api-secret-token") !== hook) return json({ ok: false }, 401);
    const u = await req.json();
    try { await update(u); } catch (e) { console.error("update", e); }
    return json({ ok: true });
  } catch (e) {
    console.error(e);
    return json({ ok: false, error: "server xatosi" }, 500);
  }
});
