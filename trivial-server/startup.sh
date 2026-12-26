#!/bin/sh
set -eu
cd /app
echo "[trivial] instalando dependencias"
rm -rf node_modules package-lock.json
npm install
echo "[trivial] arrancando servidor en puerto ${TRIVIAL_PORT:-3100}"
exec node server.js
