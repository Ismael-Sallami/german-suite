// Rutas y páginas generales.
import { $, $$, esc, store, toast, units, LEVELS, stopAudio } from "./util.js";
import { SPEC, MODS } from "./spec.js";
import { unitPage, grammarPage, wordsPage, cardsPage, phrasesPage, steps, levelProgress, refreshDue, dueCount, videoHTML, wireVideos } from "./learn.js";
import { examPage, teilPage, mockPage, leaveExam } from "./exam.js";

const app = $("#app");
const LV = {
  a1: { name: "De cero a defenderte", text: "Saludos, familia, compras, horarios y tus primeras conversaciones.", exams: 3 },
  a2: { name: "La vida diaria", text: "Piso, trabajo, viajes, pasado y planes con otras personas.", exams: 2 },
  b1: { name: "Hablar con autonomía", text: "Opinar, argumentar, contar experiencias y entender textos reales.", exams: 2 },
};

async function home() {
  const pr = {}; for (const l of LEVELS) pr[l] = await levelProgress(l);
  const cur = store.get("last"), n = dueCount();
  app.innerHTML = `<header class="stack"><h1>Alemán de cero a B1</h1><p class="lead">Mira un episodio, responde, aprende la gramática que sale en él y haz simulacros con el formato del Goethe-Zertifikat.</p>
    <div class="row">${cur ? `<a class="btn go" href="${esc(cur.h)}">Seguir: ${esc(cur.t)}</a>` : `<a class="btn go" href="#/a1/u/1">Empezar por la primera estación</a>`}${n ? `<a class="btn" href="#/cards">Repasar ${n} tarjetas</a>` : ""}</div></header>
    <section class="lines" aria-label="Niveles">${LEVELS.map((l) => `<a class="lvl lv-${l}" href="#/${l}"><span class="badge">${l.toUpperCase()}</span><span><h2>${LV[l].name}</h2><span class="soft">${LV[l].text}</span><span class="meter" style="display:block" role="img" aria-label="${pr[l].n} de ${pr[l].of} pasos"><i style="width:${pr[l].n / pr[l].of * 100}%"></i></span></span><span class="btn lite">${pr[l].n ? `${pr[l].n} de ${pr[l].of}` : "Abrir"}</span></a>`).join("")}</section>
    <section class="stack"><h2>Media hora al día</h2><div class="cols"><p><b>10 minutos.</b> Tarjetas pendientes, siempre lo primero.</p><p><b>15 minutos.</b> Un episodio con preguntas o un tema de gramática.</p><p><b>5 minutos.</b> Di o escribe algo con lo nuevo. En voz alta.</p></div></section>`;
}

async function levelPage(l) {
  const { units: us, extra } = await units(l), d = store.get("done", {}), S = SPEC[l], hist = store.get("history", []);
  app.innerHTML = `<header class="stack"><p><span class="tag">${l.toUpperCase()}</span></p><h1>${LV[l].name}</h1><p class="lead">${LV[l].text}</p></header>
    <ol class="track">${us.map((u) => { const s = steps(l, u), n = s.filter((k) => d[k]).length; return `<li class="${n === s.length ? "done" : ""}"><a href="#/${l}/u/${u.id}"><h3 lang="de">${esc(u.t)}</h3><p class="soft">${esc(u.es)}${n ? ` · ${n} de ${s.length} pasos` : ""}</p></a></li>`; }).join("")}<li class="end"><h3>Final de línea: examen ${l.toUpperCase()}</h3><p class="soft">Los simulacros de aquí abajo</p></li></ol>
    <section class="stack"><h2>Simulacros</h2><div class="cols">${Array.from({ length: LV[l].exams }, (_, i) => { const h = hist.filter((x) => x.kind === "mock" && x.l === l && x.n === i + 1).at(-1); return `<a class="panel stack" style="text-decoration:none" href="#/${l}/exam/${i + 1}"><h3>Modelltest ${i + 1}</h3><p class="soft">${Object.values(S.min).reduce((a, b) => a + b)} minutos · 4 módulos</p>${h ? `<p class="${h.pass ? "pass" : "fail"}"><b>${h.pass ? "Aprobado" : "No aprobado"}</b> la última vez</p>` : ""}</a>`; }).join("")}<a class="panel stack" style="text-decoration:none" href="#/${l}/phrases"><h3>Frases que dan puntos</h3><p class="soft">Fórmulas para escribir y hablar</p></a></div></section>
    <section class="stack"><h2>Más vídeos para el oído</h2><div class="cols">${extra.map((v) => `<div class="stack">${videoHTML(v.id, v.t)}<p><b lang="de">${esc(v.t)}</b><br><span class="soft">${esc(v.ch)} · ${esc(v.why)}</span></p></div>`).join("")}</div></section>`;
  wireVideos();
}

/** Ritmo semanal hasta la fecha del examen que elija cada persona. */
async function planHTML() {
  const p = store.get("plan"), opts = LEVELS.map((l) => `<option value="${l}" ${p?.l === l ? "selected" : ""}>${l.toUpperCase()}</option>`).join("");
  let text = "Elige nivel y fecha, y verás cuántos pasos te tocan cada semana.";
  if (p) {
    const days = Math.ceil((new Date(`${p.d}T00:00`) - new Date().setHours(0, 0, 0, 0)) / 864e5), pr = await levelProgress(p.l), left = pr.of - pr.n;
    const mocks = Array.from({ length: LV[p.l].exams }, (_, i) => store.get(`mock:${p.l}-${i + 1}`)?.finished).filter((x) => !x).length;
    const study = Math.max(1, days - 14), week = Math.ceil(left / (study / 7));
    text = days < 0 ? "Esa fecha ya ha pasado. Pon la próxima." : days === 0 ? "Es hoy. Contesta siempre: fallar no resta. Viel Erfolg!" : `<b>Quedan ${days} ${days === 1 ? "día" : "días"}.</b> ${left ? (days > 14 ? `Te faltan ${left} pasos: haz ${Math.min(week, left)} por semana y deja las dos últimas para simulacros.` : `Te faltan ${left} pasos. Con menos de dos semanas, prioriza los simulacros y las partes que peor lleves.`) : "Has terminado las estaciones."} ${mocks ? `Simulacros sin hacer: ${mocks}.` : "Simulacros hechos: haz ahora el modelo oficial."}`;
  }
  return `<section class="panel stack"><h2>Tu examen</h2><p>${text}</p><form id="plan" class="row"><label>Nivel <select name="l">${opts}</select></label><label>Fecha <input type="date" name="d" required value="${esc(p?.d || "")}"></label><button class="btn sm">Guardar</button></form></section>`;
}
function mine() {
  const list = store.get("mine", []).slice().reverse();
  app.innerHTML = `<p class="crumb"><a href="#/progress">Progreso</a></p><header class="stack"><h1>Mis respuestas</h1><p class="lead">Lo que has escrito y dicho en Schreiben y Sprechen, con su corrección. Relee los errores antes de cada simulacro.</p></header>${list.length ? list.map((x) => `<details class="panel"><summary><span class="lv-${esc(x.l)}"><span class="tag">${esc(x.l).toUpperCase()}</span></span> ${MODS[x.mod]} Teil ${Number(x.teil) + 1} · ${new Date(x.ts).toLocaleDateString("es", { day: "numeric", month: "short" })}${x.max ? ` · <b class="${x.pts / x.max >= .6 ? "pass" : "fail"}">${String(x.pts).replace(".", ",")} de ${esc(x.max)}</b>` : ""}</summary><div class="stack" style="margin-top:12px"><p class="soft" lang="de">${esc(x.task)}</p><div class="txt" lang="de"><h3>Tu respuesta</h3>${esc(x.response)}</div>${x.corrected ? `<div class="txt" lang="de"><h3>Corregida</h3>${esc(x.corrected)}</div>` : ""}${x.errors?.length ? `<div class="scroll"><table><tr><th>Has puesto</th><th>Mejor</th><th>Por qué</th></tr>${x.errors.map((e) => `<tr><td lang="de">${esc(e.original)}</td><td lang="de"><b>${esc(e.correction)}</b></td><td>${esc(e.explanation)}</td></tr>`).join("")}</table></div>` : ""}${x.tip ? `<p class="note">${esc(x.tip)}</p>` : ""}<div><button class="btn sm lite" data-del="${x.ts}">Borrar</button></div></div></details>`).join("") : `<div class="panel"><p>Aquí aparecerán tus textos cuando puntúes el primero.</p></div>`}`;
  $$("[data-del]").forEach((b) => (b.onclick = () => { store.set("mine", store.get("mine", []).filter((x) => x.ts !== Number(b.dataset.del))); mine(); }));
}

async function progress() {
  const h = store.get("history", []).slice().reverse();
  const n = store.get("mine", []).length;
  app.innerHTML = `<h1>Progreso</h1>${await planHTML()}${n ? `<div><a class="btn" href="#/mine">Mis respuestas corregidas (${n})</a></div>` : ""}${h.length ? `<div class="panel scroll"><table><tr><th>Fecha</th><th>Actividad</th><th>Resultado</th></tr>${h.slice(0, 60).map((x) => `<tr><td class="num">${new Date(x.ts).toLocaleDateString("es", { day: "numeric", month: "short" })}</td><td><span class="lv-${x.l}"><span class="tag">${x.l.toUpperCase()}</span></span> ${esc(x.name)}${x.kind === "mock" ? " (simulacro)" : ""}</td><td class="num ${x.pts / x.max >= .6 ? "pass" : "fail"}">${x.kind === "mock" && x.l === "b1" ? (x.pass ? "Aprobado" : "No aprobado") : `${String(Math.round(x.pts * 10) / 10).replace(".", ",")} de ${x.max}`}</td></tr>`).join("")}</table></div>` : `<div class="panel stack"><p>Aquí verás tus resultados cuando hagas el primer vídeo, tema o examen.</p><div><a class="btn go" href="#/a1/u/1">Empezar</a></div></div>`}
    <section class="stack"><h2>Copia de seguridad</h2><p class="soft">Todo se guarda solo en este navegador. Descarga una copia para pasarla a otro dispositivo.</p><div class="row"><button class="btn" id="exp">Descargar copia</button><label class="btn lite">Restaurar copia<input type="file" accept="application/json" id="imp" hidden></label></div></section>`;
  $("#plan").onsubmit = (e) => { e.preventDefault(); store.set("plan", { l: e.target.l.value, d: e.target.d.value }); progress(); };
  const KEYS = ["done", "cards", "history", "last", "mine", "plan"];
  $("#exp").onclick = () => { const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([JSON.stringify(Object.fromEntries(KEYS.map((k) => [k, store.get(k)])))], { type: "application/json" })); a.download = "german-suite.json"; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000); };
  $("#imp").onchange = async (e) => { try { const d = JSON.parse(await e.target.files[0].text()); if (!d || typeof d !== "object" || !KEYS.some((k) => k in d) || ["history", "mine"].some((k) => d[k] && !Array.isArray(d[k]))) throw 0; KEYS.forEach((k) => d[k] && store.set(k, d[k])); toast("Copia restaurada."); refreshDue(); progress(); } catch { toast("Ese archivo no es una copia de German Suite."); } };
}

function info() {
  app.innerHTML = `<header class="stack"><h1>Cómo es el examen</h1><p class="lead">Los simulacros copian las partes, los tiempos y el baremo del Goethe-Zertifikat para adultos (normas de septiembre de 2025). Los textos y las preguntas son propios.</p></header>
    <div class="panel scroll"><table><tr><th></th>${LEVELS.map((l) => `<th>${l.toUpperCase()}</th>`).join("")}</tr>${Object.keys(MODS).map((m) => `<tr><th>${MODS[m]}</th>${LEVELS.map((l) => `<td class="num">${SPEC[l].min[m]} min</td>`).join("")}</tr>`).join("")}<tr><th>Aprobar</th>${LEVELS.map((l) => `<td>${SPEC[l].pass}</td>`).join("")}</tr></table></div>
    <section class="stack"><h2>Modelos oficiales</h2><p>Haz también los del Goethe-Institut: son gratis y son la referencia.</p><ul>${[["A1: Übungssatz (PDF)", "https://www.goethe.de/pro/relaunch/prf/materialien/A1_sd1/sd_1_uebungssatz01.pdf"], ["A2: Übungssatz (PDF)", "https://www.goethe.de/pro/relaunch/prf/materialien/A2/A2_Uebungssatz_Erwachsene.pdf"], ["B1: Übungssatz (PDF)", "https://www.goethe.de/pro/relaunch/prf/materialien/B1/B1_Uebungssatz_Erwachsene.pdf"]].map(([t, u]) => `<li><a href="${u}" target="_blank" rel="noopener">${t}</a></li>`).join("")}</ul><p class="note">A1: desde abril de 2027 las tarjetas de Sprechen, partes 2 y 3, tienen un diseño nuevo. La tarea es la misma.</p></section>
    <section class="stack"><h2>Diferencias con el examen real</h2><ul><li>Hablar se hace con un compañero (en A1, en grupo). Aquí sus intervenciones están grabadas y no reaccionan a lo que dices.</li><li>En A2, varias preguntas de Hören usan dibujos. Aquí son palabras con un icono.</li><li>Escribir y hablar los puntúas tú con el baremo. Puedes copiar un prompt para tu propia IA o, en local, corregir con un clic.</li></ul></section>
    <section class="stack"><h2>Créditos</h2><ul><li>Vídeos: <a href="https://learngerman.dw.com/" target="_blank" rel="noopener">Deutsche Welle</a>, Easy German y otros canales, incrustados desde YouTube. Las preguntas son propias.</li><li>Voces sintéticas: <a href="https://github.com/OHF-Voice/piper1-gpl" target="_blank" rel="noopener">Piper</a> con los modelos <a href="https://github.com/thorstenMueller/Thorsten-Voice" target="_blank" rel="noopener">Thorsten</a> y Kerstin (CC0) y Eva y Karlsson (M-AILABS).</li></ul></section>`;
}

async function route() {
  leaveExam(); stopAudio();
  const p = location.hash.replace(/^#\/?/, "").split("/").filter(Boolean), l = p[0];
  document.body.className = LEVELS.includes(l) ? `lv-${l}` : "";
  $$(".bar nav a").forEach((a) => a.classList.toggle("on", a.getAttribute("href") === `#/${l}`));
  app.setAttribute("aria-busy", "true");
  try {
    if (!l) await home();
    else if (LEVELS.includes(l)) {
      if (!p[1]) await levelPage(l);
      else if (p[1] === "u") { await unitPage(l, p[2]); store.set("last", { h: location.hash, t: `${l.toUpperCase()}, ${$("h1", app)?.textContent}` }); }
      else if (p[1] === "g") await grammarPage(l, p[2]);
      else if (p[1] === "w") await wordsPage(l, p[2]);
      else if (p[1] === "phrases") await phrasesPage(l);
      else if (p[1] === "exam" && p[2]) p[3] === "mock" ? await mockPage(l, p[2]) : p[3] ? await teilPage(l, p[2], p[3], p[4] || 0) : await examPage(l, p[2]);
      else location.hash = `#/${l}`;
    } else if (l === "cards") await cardsPage();
    else if (l === "progress") await progress();
    else if (l === "mine") mine();
    else if (l === "info") info();
    else location.hash = "#/";
  } catch (e) { console.error(e); app.innerHTML = `<div class="panel stack"><h1>No se ha podido abrir</h1><p>Comprueba la conexión y recarga la página.</p><div><a class="btn go" href="#/">Ir al inicio</a></div></div>`; }
  app.removeAttribute("aria-busy"); refreshDue(); window.scrollTo(0, 0);
}
$("#theme").onclick = () => { const r = document.documentElement, dark = r.dataset.theme !== "dark"; r.dataset.theme = dark ? "dark" : "light"; store.set("theme", r.dataset.theme); };
window.addEventListener("hashchange", route);
window.addEventListener("beforeunload", leaveExam);
route();
