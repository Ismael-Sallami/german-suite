// Comprueba el contenido: formato oficial de cada examen, respuestas válidas y repartidas, y audios completos.
import { readFileSync, readdirSync, existsSync, statSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { SPEC, verdict, modulePoints } from "../site/js/spec.js";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), ".."), DATA = join(ROOT, "site/data"), AUDIO = join(ROOT, "site/audio");
const errors = []; const ok = (c, m) => { if (!c) errors.push(m); };
const json = (p) => JSON.parse(readFileSync(p, "utf8"));
const slug = (w) => w.toLowerCase().replace(/ä/g, "ae").replace(/ö/g, "oe").replace(/ü/g, "ue").replace(/ß/g, "ss").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const audio = (rel) => { const p = join(AUDIO, rel); ok(existsSync(p) && statSync(p).size > 2000, `Falta el audio ${rel}`); };
const LEVELS = ["a1", "a2", "b1"].filter((l) => existsSync(join(DATA, l)));

// Ítems por parte y número de reproducciones según las normas del Goethe-Institut
const FORMAT = {
  a1: { lesen: [5, 5, 5], hoeren: [6, 4, 5], plays: [2, 1, 2], schreiben: 2, sprechen: 3 },
  a2: { lesen: [5, 5, 5, 5], hoeren: [5, 5, 5, 5], plays: [2, 1, 1, 2], schreiben: 2, sprechen: 3 },
  b1: { lesen: [6, 6, 7, 7, 4], hoeren: [10, 5, 7, 8], plays: [2, 1, 1, 2], schreiben: 3, sprechen: 3 },
};
const EXAMS = { a1: 3, a2: 2, b1: 2 };

function choice(it, at) {
  const [q, o, a, why] = it;
  ok(typeof q === "string" && q.length > 2, `${at}: pregunta vacía`);
  if (o === "rf" || o === "jn") ok(typeof a === "boolean", `${at}: la respuesta debe ser true/false`);
  else { ok(Array.isArray(o) && o.length >= 2 && new Set(o).size === o.length, `${at}: opciones repetidas o insuficientes`); ok(Number.isInteger(a) && a >= 0 && a < o.length, `${at}: respuesta fuera de rango`); }
  ok(typeof why === "string", `${at}: falta la explicación`);
}
/** Evita que marcar siempre la misma letra dé puntos. */
function balance(idx, n, at) { if (idx.length < 10) return; for (let k = 0; k < n; k++) { const s = idx.filter((x) => x === k).length / idx.length; ok(s <= (n === 2 ? .68 : .48) && s > .1, `${at}: la opción ${k + 1} sale el ${Math.round(s * 100)} %`); } }

for (const l of LEVELS) {
  const u = json(join(DATA, l, "units.json")), g = json(join(DATA, l, "grammar.json"));
  const themes = {}, seen = new Set(); let cur;
  readFileSync(join(DATA, l, "vocab.tsv"), "utf8").split("\n").forEach((line, i) => {
    if (!line.trim()) return;
    if (line[0] === "#") { cur = line.slice(1).split("|")[0].trim(); ok(!themes[cur], `${l} vocab: tema ${cur} repetido`); themes[cur] = 0; return; }
    const c = line.split("|"); ok(c.length === 4 && c[0] && c[2] && c[3], `${l} vocab línea ${i + 1}: columnas`);
    const k = slug(c[0]); ok(!seen.has(k), `${l} vocab: «${c[0]}» repetida`); seen.add(k); themes[cur]++;
    if (c[1]) ok(/^(der|die|das) /.test(c[0]) && c[1].startsWith("die "), `${l} vocab: plural de «${c[0]}»`);
    audio(`${l}/w/${k}.mp3`);
  });
  const gids = new Set(g.topics.map((t) => t.id)), used = new Set(), vids = new Set();
  u.units.forEach((x, i) => {
    ok(x.id === i + 1, `${l} unidad ${i + 1}: numeración`); ok(themes[x.vocab] >= 20, `${l} unidad ${x.id}: vocabulario ${x.vocab}`); ok(x.task, `${l} unidad ${x.id}: falta la tarea`);
    ok(x.grammar.length > 0, `${l} unidad ${x.id}: sin gramática`); x.grammar.forEach((id) => { ok(gids.has(id), `${l} unidad ${x.id}: gramática ${id}`); used.add(id); });
    x.videos.forEach((v) => { ok(/^[\w-]{11}$/.test(v.id) && !vids.has(v.id), `${l}: vídeo ${v.id}`); vids.add(v.id); ok(v.q.length >= 3, `${l} ${v.t}: pocas preguntas`); v.q.forEach((q, k) => choice(q, `${l} ${v.t} ${k + 1}`)); });
  });
  balance(u.units.flatMap((x) => x.videos.flatMap((v) => v.q.map((q) => q[2]))), 3, `${l} vídeos`);
  u.extra.forEach((v) => ok(/^[\w-]{11}$/.test(v.id) && v.t && v.ch && v.why, `${l} extra ${v.id}`));
  for (const t of g.topics) {
    ok(used.has(t.id), `${l} gramática ${t.id}: ninguna unidad la usa`); ok(t.ex.length >= 8, `${l} ${t.id}: menos de 8 ejercicios`);
    t.ex.forEach((e, i) => {
      const at = `${l} ${t.id} ej. ${i + 1}`;
      if (e[0] === "mc") choice(e.slice(1), at);
      else if (e[0] === "gap") ok(e[1].includes("___") && e[2].length && e[2].every((x) => x.trim()), at);
      else ok(e[0] === "order" && e[2].length && e[2].every((s) => /[.!?]$/.test(s)), at);
      if (e[0] === "gap" && !e[1].includes("→")) ok(!e[2].some((x) => x.length > 3 && e[1].split("(")[0].includes(` ${x} `)), `${at}: la respuesta está en el enunciado`);
    });
  }
  json(join(DATA, l, "phrases.json")).forEach((s) => ok(s.t && s.p.length >= 5 && s.p.every((x) => x.length === 2 && x[0] && x[1]), `${l} frases ${s.t}`));

  const files = readdirSync(join(DATA, l)).filter((f) => /^exam-\d+\.json$/.test(f)); ok(files.length === EXAMS[l], `${l}: ${files.length} exámenes`);
  for (const f of files) {
    const e = json(join(DATA, l, f)), F = FORMAT[l], at0 = `${l} ${f}`; ok(f === `exam-${e.n}.json` && e.level === l, `${at0}: cabecera`);
    for (const m of ["lesen", "hoeren"]) {
      ok(e[m].length === F[m].length, `${at0} ${m}: número de partes`);
      const three = [], two = [];
      e[m].forEach((t, i) => {
        const at = `${at0} ${m} ${i + 1}`, items = t.blocks.flatMap((b) => b.items);
        ok(items.length === F[m][i], `${at}: ${items.length} preguntas`); ok(t.intro && t.es, `${at}: falta la introducción`);
        if (m === "hoeren") { ok(t.plays === F.plays[i], `${at}: reproducciones`); t.blocks.forEach((b, k) => { ok(b.script.length && b.script.every(([v, s]) => /^[mf][123]$/.test(v) && s), `${at}: guion ${k + 1}`); ok(!/\d/.test(b.script.map((x) => x[1]).join("")), `${at}: cifras en el guion ${k + 1} (escríbelas con letras)`); audio(`${l}/e${e.n}/h${i + 1}-${k + 1}.mp3`); }); }
        if (t.options) {
          const keys = t.options.filter((o) => !o.ex).map((o) => o.k); if (t.none) keys.push("x");
          items.forEach(([q, a, why]) => ok(q && keys.includes(a) && why, `${at}: «${q}» → ${a}`));
          if (!t.speakers) ok(new Set(items.map((x) => x[1])).size === items.length, `${at}: una solución se repite`);
          if (t.none) ok(items.filter((x) => x[1] === "x").length === 1, `${at}: debe haber una sin solución`);
        } else items.forEach((it, k) => { choice(it, `${at}.${k + 1}`); if (Array.isArray(it[1])) (it[1].length === 3 ? three : []).push(it[2]); else two.push(it[2] ? 0 : 1); });
      });
      balance(three, 3, `${at0} ${m} abc`); balance(two, 2, `${at0} ${m} r/f`);
    }
    ok(e.schreiben.length === F.schreiben && e.sprechen.length === F.sprechen, `${at0}: partes de Schreiben o Sprechen`);
    e.schreiben.forEach((t, i) => {
      if (t.type === "form") { ok(t.fields.filter((x) => x[2]).length === 5, `${at0} formulario: deben faltar 5 datos`); return; }
      const n = t.model.split(/\s+/).length, [lo, hi] = t.words; ok(n >= lo * .8 && n <= hi * 1.75, `${at0} Schreiben ${i + 1}: modelo de ${n} palabras para ${lo}-${hi}`); ok(t.prompt && (t.points?.length === 3 || l === "b1"), `${at0} Schreiben ${i + 1}: puntos`);
    });
    e.sprechen.forEach((t, i) => t.steps.forEach((s, k) => { ok(s.do && s.model && s.sec >= 15 && (s.show || s.hear), `${at0} Sprechen ${i + 1}.${k + 1}`); if (s.hear) audio(`${l}/e${e.n}/s${i + 1}-${k + 1}.mp3`); }));
  }
  // Los baremos deben sumar el máximo oficial
  const S = SPEC[l], top = (m) => S[m].reduce((a, t) => a + (t || []).reduce((b, c) => b + c.scale[0], 0), 0);
  ok(top("schreiben") === (l === "a1" ? 10 : S.raw.schreiben), `${l}: el baremo de Schreiben suma ${top("schreiben")}`); ok(top("sprechen") === S.raw.sprechen, `${l}: el baremo de Sprechen suma ${top("sprechen")}`);
}
const v = (l, a, b, c, d) => verdict(l, { lesen: a, hoeren: b, schreiben: c, sprechen: d });
ok(v("a1", 15, 15, 15, 15).total === 100 && v("a1", 9, 9, 9, 9).total === 60 && v("a1", 9, 9, 9, 9).pass && !v("a1", 8, 9, 9, 9).pass, "nota A1");
ok(v("a2", 20, 20, 20, 25).total === 100 && !v("a2", 20, 20, 20, 14).pass && !v("a2", 10, 10, 10, 25).pass && v("a2", 12, 12, 12, 15).pass, "nota A2");
ok(v("b1", 18, 18, 60, 60).pass && !v("b1", 17, 30, 100, 100).pass && modulePoints("b1", "lesen", 30) === 100, "nota B1");

if (errors.length) { console.error(errors.join("\n")); console.error(`\n${errors.length} errores`); process.exit(1); }
console.log(`Contenido correcto: ${LEVELS.join(", ")}`);
