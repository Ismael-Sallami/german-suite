#!/usr/bin/env python3
"""Genera con Piper los MP3 de site/audio a partir de los textos de site/data.

Solo rehace lo que ha cambiado (server/audio-manifest.json guarda una huella de cada texto).
Uso: server/.venv/bin/python server/gen_audio.py [a1 a2 b1] [--only exams|words] [--prune]

@author Ismael Sallami Moreno
"""
import argparse
import hashlib
import json
import os
import re
import subprocess
import sys
import time
import unicodedata
import urllib.request
from pathlib import Path

os.environ.setdefault("OMP_NUM_THREADS", "2")
import numpy as np  # noqa: E402
from piper_tts import PiperVoice, SynthesisConfig  # noqa: E402

ROOT = Path(__file__).resolve().parent.parent
DATA, OUT = ROOT / "site/data", ROOT / "site/audio"
MANIFEST = ROOT / "server/audio-manifest.json"
CACHE = Path(os.environ.get("PIPER_VOICES", Path.home() / ".cache/piper-voices"))
VOICES = {"m1": "thorsten-high", "m2": "karlsson-low", "f1": "kerstin-low", "f2": "eva_k-x_low", "f3": "ramona-low"}
SPEED = {"a1": 1.18, "a2": 1.1, "b1": 1.02}  # más alto = más despacio
RATE = 22050
_loaded = {}


def recompose(phonemes):
    return [c for c in unicodedata.normalize("NFC", "".join(phonemes)) if c != "\u0303"]


def voice(key):
    if key not in _loaded:
        name = VOICES[key]
        path = CACHE / f"de_DE-{name}.onnx"
        for f in (path, Path(f"{path}.json")):
            if not f.exists():
                CACHE.mkdir(parents=True, exist_ok=True)
                speaker, quality = name.rsplit("-", 1)
                url = f"https://huggingface.co/rhasspy/piper-voices/resolve/main/de/de_DE/{speaker}/{quality}/{f.name}"
                print("Descargando", f.name, flush=True)
                urllib.request.urlretrieve(url, f)
        _loaded[key] = v = PiperVoice.load(str(path))
        if "\u0327" not in v.config.phoneme_id_map:
            # Piper separa «ç» (el sonido de «ich») en dos símbolos y estas voces solo conocen el compuesto.
            original = v.phonemize
            v.phonemize = lambda text: [recompose(p) for p in original(text)]
    return _loaded[key]


def say(key, text, speed):
    v = voice(key)
    parts = [np.concatenate([c.audio_float_array for c in v.synthesize(text, SynthesisConfig(length_scale=speed))])]
    x = np.concatenate(parts)
    sr = v.config.sample_rate
    if sr != RATE:
        x = np.interp(np.arange(0, len(x), sr / RATE), np.arange(len(x)), x)
    peak = np.sqrt(np.mean(x ** 2)) or 1
    return np.clip(x * (0.09 / peak), -1, 1).astype(np.float32)


def silence(sec):
    return np.zeros(int(RATE * sec), np.float32)


def write_mp3(x, dest):
    dest.parent.mkdir(parents=True, exist_ok=True)
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-threads", "1", "-f", "f32le", "-ar", str(RATE), "-ac", "1", "-i", "-",
                    "-ac", "1", "-b:a", "40k", str(dest)], input=x.tobytes(), check=True)


def slug(w):
    w = w.lower()
    for a, b in (("ä", "ae"), ("ö", "oe"), ("ü", "ue"), ("ß", "ss")):
        w = w.replace(a, b)
    return re.sub(r"[^a-z0-9]+", "-", w).strip("-")


def jobs(level):
    """Cada audio como (ruta, [(voz, texto), …], pausa, velocidad)."""
    speed = SPEED[level]
    for path in sorted((DATA / level).glob("exam-*.json")):
        ex = json.loads(path.read_text())
        n = ex["n"]
        for t, teil in enumerate(ex["hoeren"], 1):
            for b, block in enumerate(teil["blocks"], 1):
                yield f"{level}/e{n}/h{t}-{b}.mp3", [tuple(x) for x in block["script"]], .45, speed
        for t, teil in enumerate(ex["sprechen"], 1):
            for i, step in enumerate(teil["steps"], 1):
                if step.get("hear"):
                    examiner = (level == "a1" and t == 1) or (level == "a2" and t == 2) or (level == "b1" and t == 3 and i == 2)
                    who = "f2" if examiner else ("m1" if n % 2 else "f1")
                    yield f"{level}/e{n}/s{t}-{i}.mp3", [(who, step["hear"])], .3, speed
    for line in (DATA / level / "vocab.tsv").read_text().splitlines():
        if line.strip() and not line.startswith("#"):
            w, _, _, ex = line.split("|")
            end = "" if w[-1] in "!?." else "."
            yield f"{level}/w/{slug(w)}.mp3", [("m1", w + end), ("m1", ex)], .55, 1.12


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("levels", nargs="*", default=["a1", "a2", "b1"])
    ap.add_argument("--only", choices=["exams", "words"])
    ap.add_argument("--prune", action="store_true", help="borra los MP3 que ya no usa ningún texto")
    a = ap.parse_args()
    man = json.loads(MANIFEST.read_text()) if MANIFEST.exists() else {}
    todo, wanted = [], set()
    for level in a.levels:
        for rel, script, gap, speed in jobs(level):
            wanted.add(rel)
            if a.only and (a.only == "words") != ("/w/" in rel):
                continue
            h = hashlib.sha1(json.dumps([[VOICES[v], t] for v, t in script] + [gap, speed], ensure_ascii=False).encode()).hexdigest()[:12]
            if man.get(rel) != h or not (OUT / rel).exists():
                todo.append((rel, script, gap, speed, h))
    print(f"{len(todo)} audios por generar", flush=True)
    t0 = time.time()
    for i, (rel, script, gap, speed, h) in enumerate(todo, 1):
        x = [silence(.25)]
        for v, text in script:
            x += [say(v, text, speed), silence(gap)]
        write_mp3(np.concatenate(x), OUT / rel)
        man[rel] = h
        if i % 25 == 0 or i == len(todo):
            MANIFEST.write_text(json.dumps(dict(sorted(man.items())), indent=0) + "\n")
            print(f"{i}/{len(todo)} · {time.time() - t0:.0f} s", flush=True)
    if a.prune:
        for f in OUT.rglob("*.mp3"):
            rel = str(f.relative_to(OUT))
            if rel.split("/")[0] in a.levels and rel not in wanted:
                f.unlink()
                man.pop(rel, None)
                print("Borrado", rel)
        MANIFEST.write_text(json.dumps(dict(sorted(man.items())), indent=0) + "\n")


if __name__ == "__main__":
    sys.exit(main())
