#!/bin/sh
set -eu

echo "[frontend] sincronizando configuracion de nginx"
NGINX_DEFAULT_CONF=""
if [ -d "/etc/nginx/http.d" ]; then
    NGINX_DEFAULT_CONF="/etc/nginx/http.d/default.conf"
elif [ -d "/etc/nginx/conf.d" ]; then
    NGINX_DEFAULT_CONF="/etc/nginx/conf.d/default.conf"
fi

if [ -n "$NGINX_DEFAULT_CONF" ] && [ -f "/app/nginx.conf" ]; then
    cp /app/nginx.conf "$NGINX_DEFAULT_CONF"
else
    echo "[frontend]   aviso: directorio de configuracion de nginx no encontrado o nginx.conf ausente"
fi

echo "[frontend] instalando dependencias npm"
rm -rf /app/node_modules /app/package-lock.json
npm install

echo "[frontend] compilando aplicacion React (Vite)"
npm run build

echo "[frontend] copiando build a directorio de nginx"
mkdir -p /usr/share/nginx/html
find /usr/share/nginx/html -mindepth 1 -maxdepth 1 -exec rm -rf {} +
cp -R dist/. /usr/share/nginx/html/

echo "[frontend] copiando server-info.json"
if [ -f /app/public/server-info.json ]; then
    cp /app/public/server-info.json /usr/share/nginx/html/server-info.json
fi

echo "[frontend] arrancando nginx"
exec nginx -g 'daemon off;'
