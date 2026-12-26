import { useState, useEffect, useCallback, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { generatePuzzle, solvePuzzle, checkErrors, getSudokuParams } from "./sudokuEngine";
import "./sudoku.css";

const SIZES = [
  { value: 4, label: "4×4" },
  { value: 9, label: "9×9" },
  { value: 16, label: "16×16" },
];
const DIFFICULTIES = [
  { value: "easy", label: "Fácil" },
  { value: "medium", label: "Media" },
  { value: "hard", label: "Difícil" },
  { value: "expert", label: "Extrema" },
];

function NewGameModal({ onStart, onClose }) {
  const [size, setSize] = useState(9);
  const [diff, setDiff] = useState("medium");

  return (
    <div className="sdk-modal-overlay" onClick={onClose}>
      <div className="sdk-modal" onClick={(e) => e.stopPropagation()}>
        <h2>Nuevo Sudoku</h2>
        <div className="sdk-modal-field">
          <label>Tamaño</label>
          <div className="sdk-modal-options">
            {SIZES.map((s) => (
              <button
                key={s.value}
                className={`sdk-opt ${size === s.value ? "active" : ""}`}
                onClick={() => setSize(s.value)}
              >
                {s.label}
              </button>
            ))}
          </div>
        </div>
        <div className="sdk-modal-field">
          <label>Dificultad</label>
          <div className="sdk-modal-options">
            {DIFFICULTIES.map((d) => (
              <button
                key={d.value}
                className={`sdk-opt ${diff === d.value ? "active" : ""}`}
                onClick={() => setDiff(d.value)}
              >
                {d.label}
              </button>
            ))}
          </div>
        </div>
        <div className="sdk-modal-actions">
          <button className="sdk-btn sdk-btn-cancel" onClick={onClose}>Cancelar</button>
          <button className="sdk-btn sdk-btn-start" onClick={() => onStart(size, diff)}>Generar</button>
        </div>
      </div>
    </div>
  );
}

export default function SudokuPage() {
  const navigate = useNavigate();
  const [showModal, setShowModal] = useState(true);
  const [gameData, setGameData] = useState(null);
  const [grid, setGrid] = useState(null);
  const [notes, setNotes] = useState(null);
  const [selected, setSelected] = useState(null);
  const [notesMode, setNotesMode] = useState(false);
  const [errors, setErrors] = useState(new Set());
  const [solved, setSolved] = useState(false);
  const [generating, setGenerating] = useState(false);
  const gridRef = useRef(null);

  const startGame = useCallback((size, difficulty) => {
    setShowModal(false);
    setGenerating(true);
    setSolved(false);
    setErrors(new Set());
    setNotesMode(false);
    setSelected(null);
    setTimeout(() => {
      const data = generatePuzzle(size, difficulty);
      setGameData(data);
      setGrid(data.puzzle.map((r) => [...r]));
      setNotes(Array.from({ length: data.size }, () =>
        Array.from({ length: data.size }, () => new Set())
      ));
      setGenerating(false);
    }, 50);
  }, []);

  const handleSolve = useCallback(() => {
    if (!gameData) return;
    setGrid(gameData.solution.map((r) => [...r]));
    setErrors(new Set());
    setSolved(true);
  }, [gameData]);

  const handleCheck = useCallback(() => {
    if (!gameData || !grid) return;
    const errs = checkErrors(grid, gameData.solution, gameData.size);
    setErrors(errs);
    if (errs.size === 0) {
      const full = grid.every((r) => r.every((v) => v !== 0));
      if (full) setSolved(true);
    }
  }, [gameData, grid]);

  const handleClear = useCallback(() => {
    if (!gameData) return;
    setGrid(gameData.puzzle.map((r) => [...r]));
    setNotes(Array.from({ length: gameData.size }, () =>
      Array.from({ length: gameData.size }, () => new Set())
    ));
    setErrors(new Set());
    setSolved(false);
  }, [gameData]);

  const isClue = useCallback(
    (r, c) => gameData && gameData.puzzle[r][c] !== 0,
    [gameData]
  );

  const setCellValue = useCallback(
    (r, c, val) => {
      if (!gameData || isClue(r, c) || solved) return;
      if (notesMode) {
        setNotes((prev) => {
          const next = prev.map((row) => row.map((s) => new Set(s)));
          if (val === 0) {
            next[r][c].clear();
          } else if (next[r][c].has(val)) {
            next[r][c].delete(val);
          } else {
            next[r][c].add(val);
          }
          return next;
        });
      } else {
        setGrid((prev) => {
          const next = prev.map((row) => [...row]);
          next[r][c] = val;
          return next;
        });
        if (val !== 0) {
          setNotes((prev) => {
            const next = prev.map((row) => row.map((s) => new Set(s)));
            next[r][c].clear();
            return next;
          });
        }
        setErrors((prev) => {
          const next = new Set(prev);
          next.delete(`${r}-${c}`);
          return next;
        });
      }
    },
    [gameData, isClue, notesMode, solved]
  );

  useEffect(() => {
    if (!gameData || !selected) return;
    const onKey = (e) => {
      const [r, c] = selected;
      const n = gameData.size;
      if (e.key === "ArrowUp") { e.preventDefault(); setSelected([Math.max(0, r - 1), c]); }
      else if (e.key === "ArrowDown") { e.preventDefault(); setSelected([Math.min(n - 1, r + 1), c]); }
      else if (e.key === "ArrowLeft") { e.preventDefault(); setSelected([r, Math.max(0, c - 1)]); }
      else if (e.key === "ArrowRight") { e.preventDefault(); setSelected([r, Math.min(n - 1, c + 1)]); }
      else if (e.key === "Backspace" || e.key === "Delete") { setCellValue(r, c, 0); }
      else if (e.key === "Escape") {
        if (selected) setSelected(null);
        else navigate("/");
      } else if (e.key === "n" || e.key === "N") {
        setNotesMode((m) => !m);
      } else {
        const num = parseInt(e.key, n <= 9 ? 10 : 16);
        if (!isNaN(num) && num >= 1 && num <= n) {
          setCellValue(r, c, num);
        }
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [gameData, selected, setCellValue, navigate]);

  const selectedValue = selected && grid ? grid[selected[0]][selected[1]] : null;

  function formatNum(v, n) {
    if (n <= 9) return v;
    return v.toString(16).toUpperCase();
  }

  if (showModal && !gameData) {
    return (
      <div className="sdk-page">
        <NewGameModal onStart={startGame} onClose={() => navigate("/")} />
      </div>
    );
  }

  return (
    <div className="sdk-page">
      <header className="sdk-header">
        <button className="sdk-back" onClick={() => navigate("/")}>← Volver</button>
        <h1 className="sdk-title">Sudoku</h1>
        {gameData && (
          <span className="sdk-info">
            {gameData.size}×{gameData.size}
          </span>
        )}
      </header>

      <div className="sdk-toolbar">
        <button className="sdk-btn sdk-btn-new" onClick={() => setShowModal(true)}>🎲 Nuevo</button>
        <span className="sdk-sep" />
        <button
          className={`sdk-btn sdk-btn-notes ${notesMode ? "active" : ""}`}
          onClick={() => setNotesMode((m) => !m)}
        >
          ✏️ Notas {notesMode ? "ON" : "OFF"}
        </button>
        <span className="sdk-sep" />
        <button className="sdk-btn sdk-btn-check" onClick={handleCheck}>✅ Comprobar</button>
        <button className="sdk-btn sdk-btn-solve" onClick={handleSolve}>🔮 Resolver</button>
        <button className="sdk-btn sdk-btn-clear" onClick={handleClear}>🗑️ Borrar</button>
      </div>

      {generating && (
        <div className="sdk-generating">Generando sudoku...</div>
      )}

      {solved && (
        <div className="sdk-solved-banner">🎉 ¡Sudoku completado!</div>
      )}

      {gameData && grid && !generating && (
        <div className="sdk-game-area">
          <div
            className={`sdk-grid size-${gameData.size}`}
            ref={gridRef}
            style={{
              gridTemplateColumns: `repeat(${gameData.size}, 1fr)`,
              gridTemplateRows: `repeat(${gameData.size}, 1fr)`,
            }}
          >
            {grid.map((row, r) =>
              row.map((val, c) => {
                const isSel = selected && selected[0] === r && selected[1] === c;
                const isHighlight =
                  selected &&
                  (selected[0] === r || selected[1] === c ||
                    (Math.floor(selected[0] / gameData.boxR) === Math.floor(r / gameData.boxR) &&
                      Math.floor(selected[1] / gameData.boxC) === Math.floor(c / gameData.boxC)));
                const sameVal = selectedValue && selectedValue !== 0 && val === selectedValue;
                const isErr = errors.has(`${r}-${c}`);
                const clue = isClue(r, c);
                const cellNotes = notes[r][c];
                const borderR = (c + 1) % gameData.boxC === 0 && c + 1 < gameData.size;
                const borderB = (r + 1) % gameData.boxR === 0 && r + 1 < gameData.size;

                return (
                  <div
                    key={`${r}-${c}`}
                    className={[
                      "sdk-cell",
                      isSel && "selected",
                      isHighlight && !isSel && "highlight",
                      sameVal && !isSel && "same-value",
                      isErr && "error",
                      clue && "clue",
                      borderR && "border-right",
                      borderB && "border-bottom",
                    ]
                      .filter(Boolean)
                      .join(" ")}
                    onClick={() => setSelected([r, c])}
                  >
                    {val !== 0 ? (
                      <span className="sdk-cell-value">{formatNum(val, gameData.size)}</span>
                    ) : cellNotes.size > 0 ? (
                      <div className={`sdk-notes n${gameData.size}`}>
                        {Array.from({ length: gameData.size }, (_, i) => i + 1).map((v) => (
                          <span key={v} className={`sdk-note ${cellNotes.has(v) ? "visible" : ""}`}>
                            {cellNotes.has(v) ? formatNum(v, gameData.size) : ""}
                          </span>
                        ))}
                      </div>
                    ) : null}
                  </div>
                );
              })
            )}
          </div>

          <div className={`sdk-numpad n${gameData.size}`}>
            {Array.from({ length: gameData.size }, (_, i) => i + 1).map((v) => (
              <button
                key={v}
                className="sdk-num-btn"
                onClick={() => selected && setCellValue(selected[0], selected[1], v)}
              >
                {formatNum(v, gameData.size)}
              </button>
            ))}
            <button
              className="sdk-num-btn sdk-num-erase"
              onClick={() => selected && setCellValue(selected[0], selected[1], 0)}
            >
              ⌫
            </button>
          </div>
        </div>
      )}

      {showModal && (
        <NewGameModal onStart={startGame} onClose={() => setShowModal(false)} />
      )}
    </div>
  );
}
