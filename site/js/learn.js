// Aprender: ruta por unidades, vídeos con preguntas, gramática, vocabulario y tarjetas.
import { $, $$, esc, store, toast, md, units, grammar, vocab, phrases, wordHTML, same, norm, shuffle, sayWord, speak, stopAudio, addHistory, LEVELS } from "./util.js";
import { miniQuiz, drill, keysHTML, wireKeys } from "./quiz.js";

const app = () => $("#app");
const done = () => store.get("done", {});
export const setDone = (k) => { const d = done(); d[k] ||= Date.now(); store.set("done", d); };
const cards = () => store.get("cards", {});
const DAY = 864e5, GAP = [0, 1, 2, 4, 8, 16, 32];
export const dueCount = () => Object.values(cards()).filter((c) => c.due <= Date.now()).length;
export function refreshDue() { const n = dueCount(), e = $("#due"); e.hidden = !n; e.textContent = n; }

/** Pasos de una unidad: cada vídeo, cada tema de gramática y su vocabulario. */
export function steps(l, u) { return [...u.videos.map((v) => `v:${v.id}`), ...u.grammar.map((g) => `g:${l}:${g}`), `w:${l}:${u.vocab}`]; }
export async function levelProgress(l) { const d = done(); const all = (await units(l)).units.flatMap((u) => steps(l, u)); return { n: all.filter((k) => d[k]).length, of: all.length }; }

export async function unitPage(l, id) {
  const data = await units(l), i = data.units.findIndex((u) => u.id === Number(id)), u = data.units[i];
  if (!u) { location.hash = `#/${l}`; return; }
  const [gr, vo] = [await grammar(l), await vocab(l)], d = done(), th = vo.find((t) => t.id === u.vocab);
  const tick = (k) => (d[k] ? `<span class="pass" aria-label="hecho">✓</span>` : "");
  app().innerHTML = `<p class="crumb"><a href="#/${l}">Línea ${l.toUpperCase()}</a> · Estación ${u.id} de ${data.units.length}</p>
    <header class="stack"><h1 lang="de">${esc(u.t)}</h1><p class="lead">${esc(u.es)}</p></header>
    ${u.videos.map((v, n) => `<section class="stack"><h2>${n + 1}. Mira y responde ${tick(`v:${v.id}`)}</h2><p class="soft"><i lang="de">Nicos Weg</i> ${l.toUpperCase()}, episodio ${v.n}: <span lang="de">${esc(v.t)}</span></p>${videoHTML(v.id, v.t)}
      <p class="small soft">Primera vez sin subtítulos. Segunda, con subtítulos en alemán. Después, las preguntas.</p><div class="panel" data-vq="${v.id}"></div></section>`).join("")}
    <section class="stack"><h2>${u.videos.length + 1}. Gramática</h2>${u.grammar.map((g) => { const t = gr.topics.find((x) => x.id === g); return `<div class="panel row" style="justify-content:space-between"><div><h3>${esc(t.t)} ${tick(`g:${l}:${g}`)}</h3><p class="soft">${esc(t.sum)}</p></div><a class="btn" href="#/${l}/g/${g}">Estudiar</a></div>`; }).join("")}</section>
    <section class="stack"><h2>${u.videos.length + 2}. Vocabulario</h2><div class="panel row" style="justify-content:space-between"><div><h3>${esc(th.t)} ${tick(`w:${l}:${u.vocab}`)}</h3><p class="soft">${th.words.length} palabras con audio y ejemplo</p></div><a class="btn" href="#/${l}/w/${u.vocab}">Aprender</a></div></section>
    <section class="stack"><h2>${u.videos.length + 3}. Dilo tú</h2><div class="note">${esc(u.task)}</div></section>
    <div class="row">${i ? `<a class="btn lite" href="#/${l}/u/${u.id - 1}">Anterior</a>` : ""}${data.units[i + 1] ? `<a class="btn go" href="#/${l}/u/${u.id + 1}">Siguiente estación</a>` : `<a class="btn go" href="#/${l}">Ir a los simulacros</a>`}</div>`;
  wireVideos();
  u.videos.forEach((v) => miniQuiz($(`[data-vq="${v.id}"]`), v.q, `v${v.n}-`, (h, n) => { setDone(`v:${v.id}`); addHistory({ kind: "video", l, name: v.t, pts: h, max: n }); }));
}
export const videoHTML = (id, title) => `<button type="button" class="video" data-yt="${esc(id)}" aria-label="Reproducir ${esc(title)}" style="background-image:url(https://i.ytimg.com/vi/${esc(id)}/hqdefault.jpg)"><span class="play" aria-hidden="true">▶</span></button>`;
export function wireVideos() {
  $$("[data-yt]").forEach((b) => (b.onclick = () => {
    const box = document.createElement("div"); box.className = "video";
    box.innerHTML = `<iframe src="https://www.youtube-nocookie.com/embed/${b.dataset.yt}?autoplay=1&rel=0&hl=es&cc_lang_pref=de" title="${esc(b.getAttribute("aria-label"))}" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe>`;
    stopAudio(); b.replaceWith(box);
  }));
}

export async function grammarPage(l, id) {
  const t = (await grammar(l)).topics.find((x) => x.id === id); if (!t) { location.hash = `#/${l}`; return; }
  const u = (await units(l)).units.find((x) => x.grammar.includes(id));
  app().innerHTML = `<p class="crumb"><a href="#/${l}">Línea ${l.toUpperCase()}</a>${u ? ` · <a href="#/${l}/u/${u.id}" lang="de">${esc(u.t)}</a>` : ""}</p><h1>${esc(t.t)}</h1><div class="panel theory">${md(t.theory)}</div><section class="stack"><h2>Ejercicios</h2><div class="panel" id="drill"></div></section>
    ${u ? `<div><a class="btn lite" href="#/${l}/u/${u.id}">Volver a la estación</a></div>` : ""}`;
  drill($("#drill"), t.ex, (h, n) => { if (h / n >= .7) setDone(`g:${l}:${id}`); addHistory({ kind: "gram", l, name: t.t, pts: h, max: n }); });
  $("#app").focus({ preventScroll: true }); window.scrollTo(0, 0);
}

export async function wordsPage(l, id) {
  const th = (await vocab(l)).find((x) => x.id === id); if (!th) { location.hash = `#/${l}`; return; }
  const u = (await units(l)).units.find((x) => x.vocab === id);
  const inDeck = () => th.words.filter((w) => cards()[w.k]).length;
  app().innerHTML = `<p class="crumb"><a href="#/${l}">Línea ${l.toUpperCase()}</a>${u ? ` · <a href="#/${l}/u/${u.id}" lang="de">${esc(u.t)}</a>` : ""}</p>
    <header class="stack"><h1>${esc(th.t)}</h1><p class="lead">Aprende cada sustantivo con su artículo y su plural: <b class="der">der</b> masculino, <b class="die">die</b> femenino, <b class="das">das</b> neutro.</p>
    <div class="row"><button class="btn go" id="add">Añadir a mis tarjetas</button><span class="soft" id="cnt"></span></div></header>
    <div class="panel scroll"><table><tr><th><span class="soft small">Audio</span></th><th>Alemán</th><th>Español</th></tr>${th.words.map((w, i) => `<tr><td><button class="say" data-i="${i}" aria-label="Escuchar ${esc(w.w)}">▶</button></td><td lang="de"><b>${wordHTML(w.w)}</b>${w.pl ? ` <span class="soft">· ${esc(w.pl)}</span>` : ""}<div class="small soft">${esc(w.ex)}</div></td><td>${esc(w.es)}</td></tr>`).join("")}</table></div>
    ${th.words.some((w) => /^(der|die|das) /.test(w.w)) ? `<section class="stack"><h2>¿Der, die o das?</h2><div class="panel" id="gen"></div></section>` : ""}`;
  const cnt = () => { const n = inDeck(); $("#cnt").textContent = n ? `${n} de ${th.words.length} en tus tarjetas` : ""; $("#add").disabled = n === th.words.length; }; cnt();
  $("#add").onclick = () => { const c = cards(); let t = Date.now(); th.words.forEach((w) => { c[w.k] ||= { box: 0, due: t++ }; }); store.set("cards", c); setDone(`w:${l}:${id}`); cnt(); refreshDue(); toast("Añadidas. Repásalas en Tarjetas."); };
  $$(".say").forEach((b) => (b.onclick = () => sayWord(th.words[b.dataset.i])));
  if ($("#gen")) genders($("#gen"), th.words.filter((w) => /^(der|die|das) /.test(w.w)));
}
function genders(root, list) {
  const ex = shuffle(list).slice(0, 12).map((w) => { const [a, ...r] = w.w.split(" "); return ["mc", `___ ${r.join(" ")} (${w.es})`, ["der", "die", "das"], ["der", "die", "das"].indexOf(a), w.pl ? `Plural: ${w.pl}.` : ""]; });
  root.innerHTML = `<button class="btn">Empezar (${ex.length})</button>`;
  $("button", root).onclick = () => drill(root, ex);
}

/** Tarjetas: se escribe la palabra en alemán. Cajas de Leitner a 1, 2, 4, 8, 16 y 32 días. */
export async function cardsPage() {
  const all = new Map(); for (const l of LEVELS) for (const t of await vocab(l)) for (const w of t.words) all.set(w.k, w);
  const c = cards(), total = Object.keys(c).filter((k) => all.has(k)).length;
  const due = Object.entries(c).filter(([k, x]) => all.has(k) && x.due <= Date.now()).sort((a, b) => a[1].due - b[1].due).map(([k]) => k).slice(0, 25);
  app().innerHTML = `<header class="stack"><h1>Tarjetas</h1><p class="lead">Ves el español y escribes el alemán. Lo que aciertas vuelve cada vez más tarde; lo que fallas, hoy mismo.</p></header><div id="deck" class="cardbox"></div>${total ? `<p class="soft">${total} palabras en total · ${Object.entries(c).filter(([k, x]) => all.has(k) && x.box >= 4).length} bien aprendidas</p>` : ""}`;
  const deck = $("#deck");
  if (!total) { deck.innerHTML = `<div class="panel stack"><p>Todavía no tienes palabras. Abre el vocabulario de una estación y pulsa «Añadir a mis tarjetas».</p><div><a class="btn go" href="#/a1/w/${(await vocab("a1"))[0].id}">Empezar con las primeras de A1</a></div></div>`; return; }
  let q = due, n = 0;
  const next = () => {
    refreshDue();
    if (!q.length) { deck.innerHTML = `<div class="panel stack"><h2>${n ? "Repaso terminado" : "Nada pendiente por ahora"}</h2><p>${n ? `Has repasado ${n} tarjetas.` : "Vuelve mañana o añade vocabulario nuevo."}</p>${dueCount() ? `<div><button class="btn go">Seguir</button></div>` : ""}</div>`; $("button", deck)?.addEventListener("click", cardsPage); return; }
    const k = q[0], w = all.get(k), noun = /^(der|die|das) /.test(w.w);
    deck.innerHTML = `<form class="panel stack"><p class="small soft">Quedan ${q.length}</p><div class="face"><p class="big">${esc(w.es)}</p><p class="soft">${noun ? "Escríbelo con artículo" : "Escríbelo en alemán"}</p></div><input type="text" aria-label="En alemán" lang="de" autocomplete="off" autocapitalize="off" spellcheck="false">${keysHTML}<div class="act row"><button class="btn go">Comprobar</button><button type="button" class="btn lite" id="no">No lo sé</button></div></form>`;
    const inp = $("input", deck); inp.focus({ preventScroll: true }); wireKeys(deck, () => inp);
    const end = (ok) => {
      const x = cards(), it = x[k]; it.box = ok ? Math.min(6, it.box + 1) : 0; it.due = Date.now() + (ok ? GAP[it.box] * DAY - 36e5 * 2 : 6e4); store.set("cards", x);
      q = q.slice(1); if (!ok) q.push(k); else n++;
      inp.disabled = true; inp.classList.add(ok ? "ok" : "bad");
      $(".act", deck).innerHTML = `<div class="stack" style="width:100%"><div class="why ${ok ? "ok" : "bad"}"><b lang="de">${wordHTML(w.w)}</b>${w.pl ? ` · ${esc(w.pl)}` : ""}<br><span lang="de">${esc(w.ex)}</span></div><div class="row"><button type="button" class="btn go">Siguiente</button><button type="button" class="say" aria-label="Escuchar">▶</button></div></div>`;
      $(".say", deck).onclick = () => sayWord(w); const b = $(".act .go", deck); b.onclick = next; b.focus(); sayWord(w);
    };
    $("form", deck).onsubmit = (e) => { e.preventDefault(); if (inp.disabled || !inp.value.trim()) return; const art = noun && norm(inp.value) === norm(w.w.slice(4)); if (art) { toast("Falta el artículo."); return; } end(same(inp.value, w.w)); };
    $("#no").onclick = () => end(false);
  };
  next();
}

export async function phrasesPage(l) {
  const p = await phrases(l);
  app().innerHTML = `<p class="crumb"><a href="#/${l}">Línea ${l.toUpperCase()}</a></p><header class="stack"><h1>Frases que dan puntos</h1><p class="lead">Fórmulas para escribir y hablar en el examen ${l.toUpperCase()}. Apréndelas de memoria y cambia lo que está entre corchetes.</p></header>
    ${p.map((s) => `<section class="stack"><h2>${esc(s.t)}</h2>${s.tip ? `<p class="note">${esc(s.tip)}</p>` : ""}<div class="panel scroll"><table>${s.p.map(([d, e]) => `<tr><td><button class="say" data-s="${esc(d.replace(/\[|\]/g, ""))}" aria-label="Escuchar">▶</button></td><td lang="de"><b>${esc(d)}</b></td><td>${esc(e)}</td></tr>`).join("")}</table></div></section>`).join("")}`;
  $$("[data-s]").forEach((b) => (b.onclick = () => speak(b.dataset.s)));
}
