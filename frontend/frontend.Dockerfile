# Frontend: Node (compilacion) + Nginx (servir estaticos).
# El codigo fuente se monta como volumen en /app.
# startup.sh compila la web y arranca Nginx en cada inicio del contenedor.

FROM node:22-alpine

WORKDIR /app

RUN apk add --no-cache nginx && \
    mkdir -p /usr/share/nginx/html /run/nginx

EXPOSE 80
