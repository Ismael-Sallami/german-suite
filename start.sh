#!/usr/bin/env bash
# Abre German Suite en local, con transcripción y corrección con IA si están instaladas.
# Uso: ./start.sh        DE_PORT=9000 ./start.sh
set -euo pipefail
cd "$(dirname "$0")"
if [[ ! -x server/.venv/bin/python ]]; then
  echo "Creando el entorno de Python (solo la primera vez)…"
  python3 -m venv server/.venv
  server/.venv/bin/pip install -q -r server/requirements.txt
fi
# Máximo 2 núcleos y 3 GB para no bloquear el ordenador.
LIMIT=(nice -n 10 env OMP_NUM_THREADS=2)
if command -v systemd-run >/dev/null && systemctl --user show-environment >/dev/null 2>&1; then
  LIMIT=(systemd-run --user --scope --quiet -p CPUQuota=200% -p MemoryMax=3G "${LIMIT[@]}")
fi
PORT="${DE_PORT:-8770}"
( sleep 1.5; xdg-open "http://127.0.0.1:${PORT}/" >/dev/null 2>&1 || true ) &
exec "${LIMIT[@]}" server/.venv/bin/python server/server.py --port "$PORT"
