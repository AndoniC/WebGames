# WebGames

Plataforma web de juegos de mesa y puzzles construida con React, Vite y Nginx, desplegada con Docker Compose.

## Juegos disponibles

| Juego | Estado | Descripción |
|-------|--------|-------------|
| **Crucigramas** | Disponible | Editor y jugador de crucigramas de letras y silábicos |
| Sudoku | Próximamente | Rompecabezas numérico clásico |
| Cubo Soma | Próximamente | Puzzle 3D de piezas encajables |
| Dark Stories | Próximamente | Historias de misterio con acertijos |

## Inicio rápido

```bash
docker compose up -d frontend
```

La aplicación estará disponible en **http://localhost:8555**.

## Requisitos

- [Docker](https://docs.docker.com/get-docker/) y [Docker Compose](https://docs.docker.com/compose/install/)

## Arquitectura

```
WebGames/
├── docker-compose.yml          # Orquestación de servicios
├── frontend/
│   ├── frontend.Dockerfile     # Node 22 (build) + Nginx (serve)
│   ├── startup.sh              # Compila React y arranca Nginx
│   ├── nginx.conf              # Configuración del servidor web
│   ├── vite.config.js          # Configuración de Vite
│   ├── package.json
│   └── src/
│       ├── main.jsx            # Punto de entrada React
│       ├── App.jsx             # Router principal
│       ├── pages/
│       │   └── Home.jsx        # Landing page con selector de juegos
│       └── games/
│           └── crossword/      # Juego de crucigramas
│               ├── CrosswordPage.jsx
│               ├── crosswordUtils.js
│               ├── sampleData.js
│               └── crossword.css
└── crucigramasv6.html          # Prototipo original (referencia)
```

## Stack tecnológico

- **Frontend**: React 18 · React Router · Vite
- **Servidor web**: Nginx (Alpine)
- **Contenedor**: Docker · Node 22 Alpine
- **Despliegue**: Docker Compose

## Desarrollo local

Para trabajar sin Docker:

```bash
cd frontend
npm install
npm run dev
```

Abre **http://localhost:3000** en el navegador.

## Crucigramas — Funcionalidad

### Modo Juego
- Cargar crucigramas desde archivo JSON
- Crucigrama de ejemplo integrado (botón "Random")
- Escritura por teclado con cursor automático
- Selección de palabra completa (Ctrl + click)
- Cambio de dirección horizontal/vertical
- Comprobar solución con porcentaje de acierto
- Resolver casilla actual o todo el crucigrama
- Guardar y cargar estado de partida
- Zoom (rueda del ratón) y desplazamiento (arrastrar)

### Modo Edición
- Crear crucigramas nuevos (letras o silábicos, tamaño configurable)
- Definir casillas negras con hasta 4 pistas (Ctrl + click)
- Configurar dirección y posición de inicio de cada pista
- Editar solución de casillas blancas (doble click)
- Exportar plantilla como JSON
- Probar directamente en modo juego

### Controles
| Acción | Control |
|--------|---------|
| Escribir letra | Tecla de la letra |
| Avanzar sílaba (modo silábico) | Espacio o Enter |
| Borrar | Backspace |
| Siguiente palabra | Tab |
| Seleccionar palabra | Ctrl + click |
| Copiar selección | Ctrl + C |
| Zoom | Rueda del ratón |
| Desplazar vista | Arrastrar o Shift + arrastrar |
| Deseleccionar | Escape |

## Licencia

Proyecto personal. Todos los derechos reservados.
