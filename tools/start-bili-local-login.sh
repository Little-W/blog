#!/bin/sh
set -eu

ROOT=$(CDPATH= cd -- "$(dirname -- "$0")/.." && pwd)
VENV="${XDG_DATA_HOME:-$HOME/.local/share}/yusen-bili-login-venv"

if [ ! -x "$VENV/bin/python" ]; then
  python3 -m venv "$VENV"
fi
if ! "$VENV/bin/python" -c 'import qrcode, PIL, tkinter' 2>/dev/null; then
  "$VENV/bin/python" -m pip install -r "$ROOT/tools/requirements-bili-qr-gui.txt"
fi
cd "$ROOT"
exec "$VENV/bin/python" tools/bili_local_login.py
