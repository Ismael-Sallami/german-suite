# German Suite

Alemán de cero a B1, con vídeos, gramática, vocabulario y simulacros con el formato del Goethe-Zertifikat A1, A2 y B1. Gratis, sin registro y sin publicidad propia.

**Web:** https://ismael-sallami.github.io/german-suite/

## Qué incluye

| | A1 | A2 | B1 |
|---|---|---|---|
| Unidades (2 vídeos de *Nicos Weg* cada una) | 12 | 10 | 10 |
| Temas de gramática con ejercicios | 14 | 10 | 10 |
| Palabras con audio, plural y ejemplo | 357 | 260 | 260 |
| Simulacros completos | 3 | 2 | 2 |

- **Aprender:** cada unidad lleva dos vídeos con preguntas propias, su gramática, su vocabulario y una tarea para hablar.
- **Tarjetas:** repaso espaciado (1, 2, 4, 8, 16 y 32 días), escribiendo la palabra con su artículo.
- **Practicar por partes:** cualquier Teil del examen, sin reloj, con explicación de cada respuesta y transcripción del audio.
- **Simulacro:** tiempos oficiales, audio que suena las veces que toca y no se puede parar, grabación de Sprechen y nota con el baremo oficial.
- **Micrófono:** prueba antes de hablar, nivel en directo y aviso si una grabación sale cortada.
- **Tu propia IA:** un botón copia el prompt de corrección, con el baremo, para pegarlo en ChatGPT, Claude o Gemini.
- **Progreso:** fecha de examen con ritmo semanal, historial y tus respuestas corregidas. Se guarda en tu navegador y puedes descargar una copia.

## Corrección con IA (opcional, solo en local)

En la web te puntúas tú con el baremo y un modelo delante. En tu ordenador, el servidor local transcribe lo que dices con Whisper y propone los puntos con la CLI de IA que tengas instalada (`agy`, `copilot` o `claude`).

```bash
git clone https://github.com/Ismael-Sallami/german-suite.git
cd german-suite
./start.sh
```

Hace falta Python 3.10+ y `ffmpeg`. El servidor solo escucha en `127.0.0.1` y no guarda ni textos ni audios. Al corregir, el texto de tu respuesta se envía al proveedor de la CLI elegida; el audio se transcribe en tu ordenador. Para fijar una: `DE_GRADER=claude ./start.sh`.

## Desarrollo

La web es estática, sin dependencias ni compilación. El contenido está en `site/data` y su formato, en [docs/contenido.md](docs/contenido.md).

```bash
node tests/check-site.mjs      # enlaces, sintaxis y datos sensibles
node tests/check-content.mjs   # formato oficial, respuestas y audios
server/.venv/bin/python server/gen_audio.py   # rehace los audios que hayan cambiado
```

## Límites

- Los textos y las preguntas son originales y siguen las normas públicas del Goethe-Institut (septiembre de 2025), pero no los ha revisado un examinador. Haz también los [modelos oficiales](https://www.goethe.de/de/spr/kup/prf.html).
- Las voces son sintéticas.
- Los compañeros de Sprechen están grabados y no reaccionan a lo que dices.

Este proyecto no tiene relación con el Goethe-Institut ni con Deutsche Welle.

## Créditos

- Vídeos incrustados desde YouTube: *Nicos Weg* (Deutsche Welle), Easy German, Comprehensible German, Chill German y Learn German with Anja. Los derechos son de sus autores.
- Voces: [Piper](https://github.com/OHF-Voice/piper1-gpl) con los modelos Thorsten y Kerstin (CC0) y Eva K y Karlsson ([M-AILABS](https://www.caito.de/2019/01/03/the-m-ailabs-speech-dataset/)).

Código con licencia [MIT](LICENSE). Autor: Ismael Sallami Moreno.
