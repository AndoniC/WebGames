# WebGames

Plataforma web de juegos de mesa y puzzles construida con React, Vite y Nginx, desplegada con Docker Compose.

## Juegos disponibles

| Juego | Estado | Descripción |
|-------|--------|-------------|
| **Crucigramas** | Disponible | Editor y jugador de crucigramas de letras y silábicos |
| **Sudoku** | Disponible | Generador aleatorio con 3 tamaños y 4 dificultades |
| **Cubo Soma** | Disponible | Puzzle 3D con piezas encajables en Three.js |
| **Solvable Stories** | Disponible | 300 historias de misterio con acertijos y niveles de dificultad |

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
│           ├── crossword/      # Crucigramas
│           ├── sudoku/         # Sudoku
│           ├── soma/           # Cubo Soma 3D
│           └── darkstories/    # Solvable Stories
├── resources/
│   ├── anime.json              # Crucigrama de anime
│   ├── personajes_anime_3070.json  # 3070 personajes con imágenes
│   └── anime_images/           # 2700+ imágenes de personajes
└── crucigramasv6.html          # Prototipo original (referencia)
```

## Stack tecnológico

- **Frontend**: React 18 · React Router · Vite
- **3D**: Three.js (react-three-fiber + drei)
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

## Sudoku — Funcionalidad

- Generación aleatoria con solución única garantizada
- Tamaños: 4×4, 9×9 y 16×16 (hexadecimal)
- Dificultades: Fácil, Media, Difícil, Extrema
- Modo notas: anota candidatos en las celdas (tecla N para activar/desactivar)
- Comprobar errores, resolver automáticamente o borrar progreso
- Resaltado de fila, columna, caja y números iguales
- Navegación por teclado (flechas) y numpad en pantalla

## Cubo Soma — Funcionalidad

- Renderizado 3D interactivo con Three.js
- 7 piezas Soma con colores diferenciados
- Panel de piezas con selección y rotación
- Colocación por clic en la cuadrícula 3D
- Validación visual con pieza fantasma
- Retirar piezas con Alt + clic
- Varios puzzles objetivo para resolver

## Solvable Stories — Funcionalidad

- 300 historias de misterio / pensamiento lateral
- Tarjetas con animación de volteo 3D
- Tres niveles de vista: cuadrícula → seleccionada → zoom (doble clic)
- Barra de dificultad visual (1-10) con gradiente de color
- Navegación completa por teclado (Escape para retroceder)
- Atenuado de tarjetas no seleccionadas

## Funcionalidades generales

- Indicador de IP LAN/WAN en la esquina inferior derecha de todas las páginas
- Interfaz oscura con diseño coherente en todos los juegos
- Responsive para móvil y escritorio

## Licencia

Proyecto personal. Todos los derechos reservados.
