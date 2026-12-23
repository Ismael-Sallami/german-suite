// Utilidades comunes: DOM, almacenamiento, carga de contenido y comparación de respuestas.
export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => [...r.querySelectorAll(s)];
export const LEVELS = ["a1", "a2", "b1"];
export const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
export const mmss = (s) => `${Math.floor(Math.max(0, s) / 60)}:${String(Math.max(0, Math.floor(s)) % 60).padStart(2, "0")}`;
export const words = (t) => (String(t).trim().match(/[\p{L}\p{N}]+(?:[-'’.:][\p{L}\p{N}]+)*/gu) || []).length;

export const store = {
  get(k, d = null) { try { const v = localStorage.getItem("de:" + k); return v == null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem("de:" + k, JSON.stringify(v)); } catch { toast("El navegador no deja guardar el progreso."); } },
  del(k) { try { localStorage.removeItem("de:" + k); } catch { /* sin almacenamiento */ } },
};

let toastTimer;
export function toast(msg) {
  const t = $("#toast"); t.textContent = msg; t.classList.add("on");
  clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove("on"), 3200);
}

/** Marcado mínimo para la teoría: **negrita**, `código`, listas con "- " y tablas con "|". */
export function md(src) {
  const inline = (s) => esc(s).replace(/\*\*(.+?)\*\*/g, "<b>$1</b>").replace(/`(.+?)`/g, "<code>$1</code>");
  return String(src).split(/\n\n+/).map((b) => {
    const ls = b.split("\n");
    if (ls.every((l) => l.startsWith("- "))) return `<ul>${ls.map((l) => `<li>${inline(l.slice(2))}</li>`).join("")}</ul>`;
    if (ls.length > 1 && ls.every((l) => l.includes("|"))) {
      const [h, ...r] = ls.map((l) => l.split("|").map((c) => inline(c.trim())));
      return `<div class="scroll"><table><tr>${h.map((c) => `<th>${c}</th>`).join("")}</tr>${r.map((x) => `<tr>${x.map((c) => `<td>${c}</td>`).join("")}</tr>`).join("")}</table></div>`;
    }
    return `<p>${ls.map(inline).join("<br>")}</p>`;
  }).join("");
}

const cache = new Map();
async function load(path, kind) {
  if (!cache.has(path)) {
    const p = fetch(path).then((r) => { if (!r.ok) throw new Error(`No se pudo cargar ${path}`); return r[kind](); });
    cache.set(path, p); p.catch(() => cache.delete(path));
  }
  return cache.get(path);
}
export const units = (l) => load(`data/${l}/units.json`, "json");
export const grammar = (l) => load(`data/${l}/grammar.json`, "json");
export const exam = (l, n) => load(`data/${l}/exam-${n}.json`, "json");
export const phrases = (l) => load(`data/${l}/phrases.json`, "json");
export const slug = (w) => w.toLowerCase().replace(/ä/g, "ae").replace(/ö/g, "oe").replace(/ü/g, "ue").replace(/ß/g, "ss").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

/** vocab.tsv: "# id | título" abre un tema; cada línea es palabra|plural|español|ejemplo. */
export async function vocab(l) {
  const themes = []; const raw = await load(`data/${l}/vocab.tsv`, "text");
  for (const line of raw.split("\n")) {
    if (!line.trim()) continue;
    if (line.startsWith("#")) { const [id, t] = line.slice(1).split("|").map((x) => x.trim()); themes.push({ id, t, words: [] }); continue; }
    const [w, pl, es, ex] = line.split("|").map((x) => x.trim());
    themes.at(-1).words.push({ w, pl, es, ex, l, k: `${l}:${slug(w)}` });
  }
  return themes;
}
export const wordHTML = (w) => {
  const m = w.match(/^(der|die|das) (.+)$/);
  return m ? `<span class="art ${m[1]}">${m[1]}</span> ${esc(m[2])}` : esc(w);
};

/** Compara sin mayúsculas ni puntuación; acepta ae/oe/ue/ss para quien no tiene teclado alemán. */
export const norm = (s) => String(s).toLowerCase().replace(/ä/g, "ae").replace(/ö/g, "oe").replace(/ü/g, "ue").replace(/ß/g, "ss").replace(/[.,;:!?¿¡"„“”'’()]/g, " ").replace(/\s+/g, " ").trim();
export const same = (a, list) => [].concat(list).some((x) => norm(x) === norm(a));

export function shuffle(a) { const r = [...a]; for (let i = r.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [r[i], r[j]] = [r[j], r[i]]; } return r; }

// ---------------------------------------------------------------- audio
let current = null, stopFns = new Set();
export function stopAudio() { current?.pause(); current = null; window.speechSynthesis?.cancel(); stopFns.forEach((f) => f()); stopFns.clear(); }
/** Reproduce un MP3 y resuelve al terminar: true si sonó entero, false si se paró o falló. */
export function playFile(src, onProgress = () => {}) {
  stopAudio();
  return new Promise((res) => {
    const a = new Audio(src); current = a;
    const end = (ok) => { stopFns.delete(cancel); res(ok); };
    const cancel = () => end(false);
    stopFns.add(cancel);
    a.ontimeupdate = () => onProgress(a.currentTime, a.duration || 0);
    a.onended = () => end(true); a.onerror = () => end(false);
    a.play().catch(() => end(false));
  });
}
export function speak(text) {
  if (!window.speechSynthesis) return;
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text); u.lang = "de-DE"; u.rate = .88;
  const v = speechSynthesis.getVoices().find((x) => x.lang.startsWith("de")); if (v) u.voice = v;
  speechSynthesis.speak(u);
}
/** Palabra del vocabulario: MP3 propio y, si falta, la voz alemana del navegador. */
export async function sayWord(v) {
  const t = Date.now(); const ok = await playFile(`audio/${v.l}/w/${slug(v.w)}.mp3`);
  if (!ok && Date.now() - t < 400 && !current?.currentTime) speak(`${v.w}. ${v.ex || ""}`);
}

// ---------------------------------------------------------------- servidor local (opcional)
let healthP;
export const health = () => (healthP ??= /^(localhost|127\.0\.0\.1)$/.test(location.hostname)
  ? fetch("api/health").then((r) => (r.ok ? r.json() : null)).catch(() => null) : Promise.resolve(null));

export function addHistory(item) { const h = store.get("history", []); h.push({ ts: Date.now(), ...item }); store.set("history", h.slice(-500)); }
