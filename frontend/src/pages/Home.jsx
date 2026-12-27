import { Link } from "react-router-dom";
import "./Home.css";

const games = [
  {
    id: "crossword",
    title: "Crucigramas",
    description: "Juega y crea crucigramas de letras y silábicos",
    icon: "✏️",
    path: "/crossword",
    available: true,
  },
  {
    id: "sudoku",
    title: "Sudoku",
    description: "El clásico rompecabezas numérico",
    icon: "🔢",
    path: "/sudoku",
    available: true,
  },
  {
    id: "soma",
    title: "Cubo Soma",
    description: "Resuelve el cubo Soma en 3D",
    icon: "🧊",
    path: "/soma",
    available: true,
  },
  {
    id: "darkstories",
    title: "Solvable Stories",
    description: "Historias de misterio con acertijos",
    icon: "🕵️",
    path: "/darkstories",
    available: true,
  },
  {
    id: "animequiz",
    title: "Anime Quiz",
    description: "Adivina el personaje de anime por su imagen",
    icon: "🎌",
    path: "/animequiz",
    available: true,
  },
  {
    id: "trivial",
    title: "Trivial",
    description: "Juego multijugador de preguntas por equipos",
    icon: "🧠",
    path: "/trivial",
    available: true,
  },
  {
    id: "hanoi",
    title: "Torres de Hanoi",
    description: "El clásico rompecabezas de torres y discos",
    icon: "🗼",
    path: "/hanoi",
    available: true,
  },
];

export default function Home() {
  return (
    <div className="home">
      <header className="home-header">
        <h1>WebGames</h1>
        <p>Plataforma de juegos web</p>
      </header>

      <div className="games-grid">
        {games.map((game) =>
          game.available ? (
            <Link key={game.id} to={game.path} className="game-card">
              <span className="game-icon">{game.icon}</span>
              <h2>{game.title}</h2>
              <p>{game.description}</p>
            </Link>
          ) : (
            <div key={game.id} className="game-card disabled">
              <span className="game-icon">{game.icon}</span>
              <h2>{game.title}</h2>
              <p>{game.description}</p>
              <span className="coming-soon">Próximamente</span>
            </div>
          )
        )}
      </div>
    </div>
  );
}
