// Preguntas: opción múltiple, verdadero/falso, huecos y ordenar frases. Las usan vídeos, gramática y exámenes.
import { $, $$, esc, same, shuffle } from "./util.js";

const LETTERS = "abcdefghi";
/** Normaliza [pregunta, opciones, respuesta, explicación]. opciones puede ser "rf" (Richtig/Falsch) o "jn" (Ja/Nein). */
export function item([q, o, a, why]) {
  if (o === "rf" || o === "jn") return { q, o: o === "rf" ? ["Richtig", "Falsch"] : ["Ja", "Nein"], a: a ? 0 : 1, why, inline: true };
  return { q, o, a, why };
}
export function choiceHTML(it, id, n, val) {
  return `<fieldset class="q" data-q="${id}"><legend><span class="n">${n}</span>${esc(it.q)}</legend><div class="opts ${it.inline ? "inline" : ""}">
    ${it.o.map((o, i) => `<label class="opt"><input type="radio" name="${id}" value="${i}" ${val === i ? "checked" : ""}><span>${it.inline ? "" : `<b>${LETTERS[i]}</b>&ensp;`}${esc(o)}</span></label>`).join("")}</div></fieldset>`;
}
export function matchHTML(it, id, n, val, keys) {
  return `<fieldset class="q" data-q="${id}"><legend><span class="n">${n}</span>${esc(it.q)}</legend><label class="row"><span class="small soft">Lösung</span>
    <select name="${id}"><option value="">–</option>${keys.map((k) => `<option value="${esc(k.v)}" ${val === k.v ? "selected" : ""}>${esc(k.t)}</option>`).join("")}</select></label></fieldset>`;
}
/** Marca un ítem ya respondido y añade la explicación. */
export function mark(root, id, it, val, rightText) {
  const f = $(`[data-q="${id}"]`, root); if (!f) return;
  const ok = val === it.a;
  if (it.o) $$(".opt", f).forEach((l, i) => { l.classList.toggle("ok", i === it.a); l.classList.toggle("bad", i === val && !ok); });
  $$("input,select", f).forEach((x) => (x.disabled = true));
  f.insertAdjacentHTML("beforeend", `<div class="why ${ok ? "ok" : "bad"}"><b>${ok ? "Correcto." : `Respuesta: ${esc(rightText ?? it.o[it.a])}.`}</b> ${esc(it.why || "")}</div>`);
}

/** Cuestionario sencillo de opción múltiple. done(aciertos, total). */
export function miniQuiz(root, raw, prefix, done) {
  const its = raw.map(item);
  root.innerHTML = `<form class="stack">${its.map((it, i) => choiceHTML(it, `${prefix}${i}`, i + 1)).join("")}<div><button class="btn go">Comprobar</button></div><div class="res" role="status"></div></form>`;
  $("form", root).onsubmit = (e) => {
    e.preventDefault();
    const vals = its.map((_, i) => { const c = $(`input[name="${prefix}${i}"]:checked`, root); return c ? Number(c.value) : null; });
    if (vals.includes(null)) { $(".res", root).textContent = "Responde todas las preguntas antes de comprobar."; return; }
    its.forEach((it, i) => mark(root, `${prefix}${i}`, it, vals[i]));
    const hits = vals.filter((v, i) => v === its[i].a).length;
    $(".btn", root).remove();
    $(".res", root).innerHTML = `<b>${hits} de ${its.length}</b> <button type="button" class="btn sm lite">Repetir</button>`;
    $(".res button", root).onclick = () => miniQuiz(root, raw, prefix, done);
    done?.(hits, its.length);
  };
}

export const keysHTML = `<div class="row keys" aria-label="Letras alemanas">${["ä", "ö", "ü", "ß", "Ä", "Ö", "Ü"].map((k) => `<button type="button" data-key="${k}">${k}</button>`).join("")}</div>`;
export function wireKeys(root, field) {
  $$("[data-key]", root).forEach((b) => { b.onmousedown = (e) => e.preventDefault(); b.onclick = () => { const f = field(); if (!f || f.disabled) return; f.setRangeText(b.dataset.key, f.selectionStart, f.selectionEnd, "end"); f.focus(); f.dispatchEvent(new Event("input", { bubbles: true })); }; });
}

const splitWords = (s) => s.replace(/[.!?]$/, "").split(" ");
/** Ejercicios uno a uno: ["mc"|"gap"|"order", enunciado, …]. Los fallados vuelven al final hasta acertarlos. */
export function drill(root, list, done) {
  let queue = list.map((ex) => ({ ex, first: true })), hits = 0; const total = list.length;
  const next = () => {
    if (!queue.length) { root.innerHTML = `<div class="stack"><p class="score ${hits / total >= .7 ? "pass" : "fail"}">${hits}/${total}</p><p>aciertos a la primera. ${hits / total >= .7 ? "Tema superado." : "Repasa la explicación y vuelve a intentarlo: necesitas un 70 %."}</p><div><button class="btn">Repetir ejercicios</button></div></div>`; $("button", root).onclick = () => drill(root, list, done); done?.(hits, total); return; }
    const cur = queue.shift(); const [type, prompt, x, y, z] = cur.ex;
    const head = `<p class="small soft">Quedan ${queue.length + 1}${cur.first ? "" : " · repaso de un fallo"}</p>`;
    const finish = (ok, right, why) => {
      if (cur.first && ok) hits++;
      if (!ok) queue.push({ ex: cur.ex, first: false });
      $(".act", root).innerHTML = `<div class="stack"><div class="why ${ok ? "ok" : "bad"}"><b>${ok ? "Correcto." : `Respuesta: ${esc(right)}`}</b> ${esc(why || "")}</div><div><button type="button" class="btn go">Siguiente</button></div></div>`;
      const b = $(".act button", root); b.onclick = next; b.focus();
    };
    if (type === "mc") {
      const it = { q: prompt, o: x, a: y };
      root.innerHTML = `<div class="stack">${head}${choiceHTML(it, "d", "")}<div class="act"></div></div>`;
      $$("input", root).forEach((r) => (r.onchange = () => { const v = Number(r.value); $$(".opt", root).forEach((l, i) => { l.classList.toggle("ok", i === y); l.classList.toggle("bad", i === v && v !== y); }); $$("input", root).forEach((i) => (i.disabled = true)); finish(v === y, x[y], z); }));
    } else if (type === "gap") {
      root.innerHTML = `<form class="stack">${head}<label class="stack"><b>${esc(prompt)}</b><input type="text" autocomplete="off" autocapitalize="off" spellcheck="false" lang="de"></label>${keysHTML}<div class="act"><button class="btn go">Comprobar</button></div></form>`;
      const inp = $("input", root); inp.focus({ preventScroll: true }); wireKeys(root, () => inp);
      $("form", root).onsubmit = (e) => { e.preventDefault(); if (inp.disabled || !inp.value.trim()) return; const ok = same(inp.value, x); inp.disabled = true; inp.classList.add(ok ? "ok" : "bad"); finish(ok, [].concat(x)[0], y); };
    } else {
      const answers = [].concat(x); let left = shuffle(splitWords(answers[0]).map((w, i) => ({ w, i }))), out = [];
      root.innerHTML = `<div class="stack">${head}<p><b>Ordena:</b> ${esc(prompt)}</p><div class="tiles out" aria-label="Tu frase"></div><div class="tiles in" aria-label="Palabras"></div><div class="act"><button type="button" class="btn go">Comprobar</button></div></div>`;
      const draw = () => { for (const [sel, arr, to] of [[".out", out, left], [".in", left, out]]) { $(sel, root).innerHTML = arr.map((t, i) => `<button type="button" data-i="${i}" lang="de">${esc(t.w)}</button>`).join(""); $$(sel + " button", root).forEach((b) => (b.onclick = () => { to.push(arr.splice(Number(b.dataset.i), 1)[0]); draw(); })); } };
      draw();
      $(".act button", root).onclick = () => { if (left.length) return; $$(".tiles button", root).forEach((b) => (b.disabled = true)); finish(same(out.map((t) => t.w).join(" "), answers), answers[0], y); };
    }
  };
  next();
}
