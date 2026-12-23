# Formato del contenido

Todo está en `site/data/<nivel>/` (`a1`, `a2`, `b1`). `tests/check-content.mjs` comprueba estas reglas.

## Preguntas

`[pregunta, opciones, respuesta, explicación]`

- Opción múltiple: `["Was trinkt er?", ["Tee", "Saft"], 0, "…"]`, con el índice de la correcta.
- Richtig/Falsch: `["…", "rf", true, "…"]`. Ja/Nein: `"jn"`.
- Relacionar (partes con `options`): `["situación", "c", "…"]`, o `"x"` si no hay solución.

## Archivos

- `units.json`: unidades con `videos` (id de YouTube, episodio, título y 3 preguntas), `grammar` (ids), `vocab` (id del tema) y `task`.
- `grammar.json`: `theory` admite `**negrita**`, `` `código` ``, listas con `- ` y tablas con `|`. Ejercicios:
  - `["mc", enunciado, opciones, índice, explicación]`
  - `["gap", "frase con ___", [respuestas válidas], explicación]`
  - `["order", "frase en español", [órdenes válidos], explicación]`
- `vocab.tsv`: `# id | Título` abre un tema. Después, `palabra|plural|español|ejemplo`.
- `phrases.json`: fórmulas para escribir y hablar.
- `exam-N.json`: `lesen`, `hoeren`, `schreiben` y `sprechen`, una entrada por Teil.

## Audio

`server/gen_audio.py` lee los guiones y crea `site/audio/<nivel>/e<N>/h<teil>-<texto>.mp3`, `s<teil>-<paso>.mp3` y `w/<palabra>.mp3`. En los guiones, los números van con letras. Voces: `m1`, `m2`, `f1`, `f2`, `f3`.
