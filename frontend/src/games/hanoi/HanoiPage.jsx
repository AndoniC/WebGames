import { useState, useEffect, useRef, useCallback } from "react";
import { Link } from "react-router-dom";
import "./hanoi.css";

const DISK_COLORS = [
  "#e74c3c", "#e67e22", "#f1c40f", "#2ecc71",
  "#1abc9c", "#3498db", "#9b59b6", "#e84393",
  "#fd79a8", "#00cec9"
];

function formatTime(seconds) {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${m}:${s.toString().padStart(2, "0")}`;
}

export default function HanoiPage() {
  const [view, setView] = useState("menu");
  const [numDisks, setNumDisks] = useState(5);
  const [towers, setTowers] = useState([[], [], []]);
  const [selected, setSelected] = useState(null);
  const [moves, setMoves] = useState(0);
  const [timer, setTimer] = useState(0);
  const [running, setRunning] = useState(false);
  const [won, setWon] = useState(false);
  const [history, setHistory] = useState([]);
  const [autoSolving, setAutoSolving] = useState(false);
  const autoRef = useRef(false);
  const timerRef = useRef(null);
  const pegsRef = useRef(null);
  const [drag, setDrag] = useState(null);

  const minMoves = Math.pow(2, numDisks) - 1;

  useEffect(() => {
    if (running && !won) {
      timerRef.current = setInterval(() => setTimer(t => t + 1), 1000);
      return () => clearInterval(timerRef.current);
    }
    return () => clearInterval(timerRef.current);
  }, [running, won]);

  const startGame = useCallback((disks) => {
    const initial = [[], [], []];
    for (let i = disks; i >= 1; i--) initial[0].push(i);
    setTowers(initial);
    setSelected(null);
    setMoves(0);
    setTimer(0);
    setWon(false);
    setRunning(true);
    setHistory([]);
    setAutoSolving(false);
    autoRef.current = false;
    setView("game");
  }, []);

  const checkWin = useCallback((t) => {
    return t[2].length === numDisks;
  }, [numDisks]);

  const moveDisk = useCallback((from, to) => {
    setTowers(prev => {
      const next = prev.map(t => [...t]);
      if (next[from].length === 0) return prev;
      const disk = next[from][next[from].length - 1];
      const topTo = next[to].length > 0 ? next[to][next[to].length - 1] : Infinity;
      if (disk > topTo) return prev;
      next[from].pop();
      next[to].push(disk);
      setMoves(m => m + 1);
      setHistory(h => [...h, { from, to }]);
      if (checkWin(next)) {
        setWon(true);
        setRunning(false);
      }
      return next;
    });
  }, [checkWin]);

  const handlePegClick = (pegIndex) => {
    if (won || autoSolving) return;
    if (!running) setRunning(true);

    if (selected === null) {
      if (towers[pegIndex].length > 0) {
        setSelected(pegIndex);
      }
    } else {
      if (pegIndex === selected) {
        setSelected(null);
      } else {
        const disk = towers[selected][towers[selected].length - 1];
        const topTarget = towers[pegIndex].length > 0
          ? towers[pegIndex][towers[pegIndex].length - 1]
          : Infinity;
        if (disk < topTarget) {
          moveDisk(selected, pegIndex);
        }
        setSelected(null);
      }
    }
  };

  const handleDiskPointerDown = (e, pegIdx) => {
    if (won || autoSolving) return;
    const peg = towers[pegIdx];
    if (peg.length === 0) return;
    const diskVal = peg[peg.length - 1];
    e.preventDefault();
    e.target.setPointerCapture(e.pointerId);
    if (!running) setRunning(true);
    setSelected(pegIdx);
    setDrag({ fromPeg: pegIdx, disk: diskVal, x: e.clientX, y: e.clientY });
  };

  const handleDragMove = (e) => {
    if (!drag) return;
    setDrag(prev => prev ? { ...prev, x: e.clientX, y: e.clientY } : null);
  };

  const handleDragEnd = (e) => {
    if (!drag) return;
    const container = pegsRef.current;
    if (container) {
      const rect = container.getBoundingClientRect();
      const relX = e.clientX - rect.left;
      const pegWidth = rect.width / 3;
      const targetPeg = Math.min(2, Math.max(0, Math.floor(relX / pegWidth)));
      if (targetPeg !== drag.fromPeg) {
        const topTarget = towers[targetPeg].length > 0
          ? towers[targetPeg][towers[targetPeg].length - 1]
          : Infinity;
        if (drag.disk < topTarget) {
          moveDisk(drag.fromPeg, targetPeg);
        }
      }
    }
    setDrag(null);
    setSelected(null);
  };

  const undoMove = () => {
    if (history.length === 0 || autoSolving) return;
    const last = history[history.length - 1];
    setTowers(prev => {
      const next = prev.map(t => [...t]);
      const disk = next[last.to].pop();
      next[last.from].push(disk);
      return next;
    });
    setMoves(m => m - 1);
    setHistory(h => h.slice(0, -1));
    setWon(false);
    if (!running) setRunning(true);
  };

  const resetGame = () => {
    autoRef.current = false;
    setAutoSolving(false);
    startGame(numDisks);
  };

  // Auto-solve using iterative Hanoi algorithm
  const autoSolve = useCallback(() => {
    if (autoSolving) {
      autoRef.current = false;
      setAutoSolving(false);
      return;
    }

    const initial = [[], [], []];
    for (let i = numDisks; i >= 1; i--) initial[0].push(i);
    setTowers(initial);
    setSelected(null);
    setMoves(0);
    setTimer(0);
    setHistory([]);
    setWon(false);
    setRunning(true);
    setAutoSolving(true);
    autoRef.current = true;

    const solveMoves = [];
    function hanoi(n, from, to, aux) {
      if (n === 0) return;
      hanoi(n - 1, from, aux, to);
      solveMoves.push({ from, to });
      hanoi(n - 1, aux, to, from);
    }
    hanoi(numDisks, 0, 2, 1);

    let state = initial.map(t => [...t]);
    let step = 0;

    const interval = setInterval(() => {
      if (!autoRef.current || step >= solveMoves.length) {
        clearInterval(interval);
        if (autoRef.current) {
          setAutoSolving(false);
          autoRef.current = false;
        }
        return;
      }
      const move = solveMoves[step];
      const next = state.map(t => [...t]);
      const disk = next[move.from].pop();
      next[move.to].push(disk);
      state = next;
      step++;

      setTowers([...next]);
      setMoves(step);
      setHistory(solveMoves.slice(0, step));

      if (next[2].length === numDisks) {
        setWon(true);
        setRunning(false);
        setAutoSolving(false);
        autoRef.current = false;
        clearInterval(interval);
      }
    }, numDisks <= 5 ? 400 : numDisks <= 7 ? 150 : 50);

    return () => clearInterval(interval);
  }, [numDisks, autoSolving]);

  if (view === "menu") {
    return (
      <div className="hanoi-container">
        <Link to="/" className="hanoi-back">← Inicio</Link>
        <div className="hanoi-menu">
          <h1>🗼 Torres de Hanoi</h1>
          <p className="hanoi-desc">
            Mueve todos los discos de la primera torre a la última.
            Solo puedes mover un disco a la vez y nunca colocar uno grande sobre uno pequeño.
          </p>

          <div className="hanoi-config">
            <label>Número de discos</label>
            <div className="hanoi-disk-selector">
              {[3, 4, 5, 6, 7, 8, 9, 10].map(n => (
                <button
                  key={n}
                  className={`hanoi-disk-btn ${numDisks === n ? "active" : ""}`}
                  onClick={() => setNumDisks(n)}
                >
                  {n}
                </button>
              ))}
            </div>
            <div className="hanoi-min-moves">
              Movimientos mínimos: <strong>{Math.pow(2, numDisks) - 1}</strong>
            </div>
          </div>

          <button className="hanoi-start-btn" onClick={() => startGame(numDisks)}>
            Jugar
          </button>

          <div className="hanoi-preview">
            <div className="hanoi-preview-pegs">
              {[0, 1, 2].map(p => (
                <div key={p} className="hanoi-preview-peg">
                  <div className="hanoi-preview-rod" />
                  <div className="hanoi-preview-base" />
                  {p === 0 && Array.from({ length: Math.min(numDisks, 6) }, (_, i) => {
                    const disk = Math.min(numDisks, 6) - i;
                    const width = 30 + (disk / Math.min(numDisks, 6)) * 70;
                    return (
                      <div
                        key={i}
                        className="hanoi-preview-disk"
                        style={{
                          width: `${width}%`,
                          backgroundColor: DISK_COLORS[(disk - 1) % DISK_COLORS.length],
                          bottom: `${i * 18 + 4}px`
                        }}
                      />
                    );
                  })}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="hanoi-container">
      <div className="hanoi-topbar">
        <button className="hanoi-topbar-btn" onClick={() => { autoRef.current = false; setAutoSolving(false); setRunning(false); setView("menu"); }}>
          ← Menú
        </button>
        <div className="hanoi-stats">
          <div className="hanoi-stat">
            <span className="hanoi-stat-label">Movimientos</span>
            <span className="hanoi-stat-value">{moves}</span>
          </div>
          <div className="hanoi-stat">
            <span className="hanoi-stat-label">Mínimo</span>
            <span className="hanoi-stat-value">{minMoves}</span>
          </div>
          <div className="hanoi-stat">
            <span className="hanoi-stat-label">Tiempo</span>
            <span className="hanoi-stat-value">{formatTime(timer)}</span>
          </div>
        </div>
        <div className="hanoi-topbar-actions">
          <button className="hanoi-topbar-btn" onClick={undoMove} disabled={history.length === 0 || autoSolving} title="Deshacer">↩</button>
          <button className="hanoi-topbar-btn" onClick={resetGame} title="Reiniciar">🔄</button>
          <button className={`hanoi-topbar-btn ${autoSolving ? "active" : ""}`} onClick={autoSolve} title="Auto-resolver">🤖</button>
        </div>
      </div>

      {won && (
        <div className="hanoi-win-overlay" onClick={() => {}}>
          <div className="hanoi-win-dialog">
            <h2>🎉 ¡Completado!</h2>
            <div className="hanoi-win-stats">
              <p><strong>{numDisks}</strong> discos</p>
              <p><strong>{moves}</strong> movimientos {moves === minMoves && <span className="hanoi-perfect">¡Perfecto!</span>}</p>
              <p><strong>{formatTime(timer)}</strong> tiempo</p>
              {moves > minMoves && <p className="hanoi-extra">({moves - minMoves} movimientos extra)</p>}
            </div>
            <div className="hanoi-win-actions">
              <button onClick={resetGame}>Jugar de nuevo</button>
              <button onClick={() => { setNumDisks(n => Math.min(n + 1, 10)); startGame(Math.min(numDisks + 1, 10)); }}>
                Siguiente ({Math.min(numDisks + 1, 10)} discos)
              </button>
              <button onClick={() => { autoRef.current = false; setView("menu"); }}>Menú</button>
            </div>
          </div>
        </div>
      )}

      <div className="hanoi-game" onPointerMove={handleDragMove} onPointerUp={handleDragEnd}>
        <div className="hanoi-pegs" ref={pegsRef}>
          {towers.map((peg, pegIdx) => (
            <div
              key={pegIdx}
              className={`hanoi-peg ${selected === pegIdx ? "selected" : ""} ${
                selected !== null && selected !== pegIdx ? "target" : ""
              }`}
              onClick={() => { if (!drag) handlePegClick(pegIdx); }}
            >
              <div className="hanoi-rod" />
              <div className="hanoi-base" />
              <div className="hanoi-disks">
                {peg.map((disk, diskIdx) => {
                  const maxWidth = 90;
                  const minWidth = 20;
                  const width = minWidth + ((disk) / numDisks) * (maxWidth - minWidth);
                  const isTop = diskIdx === peg.length - 1;
                  const isDragged = drag && drag.fromPeg === pegIdx && isTop;
                  return (
                    <div
                      key={disk}
                      className={`hanoi-disk ${isTop && selected === pegIdx && !drag ? "lifted" : ""} ${isDragged ? "dragging" : ""}`}
                      style={{
                        width: `${width}%`,
                        backgroundColor: DISK_COLORS[(disk - 1) % DISK_COLORS.length],
                        touchAction: isTop ? "none" : undefined,
                      }}
                      onPointerDown={isTop ? (e) => handleDiskPointerDown(e, pegIdx) : undefined}
                    >
                      {numDisks <= 7 && <span className="hanoi-disk-num">{disk}</span>}
                    </div>
                  );
                })}
              </div>
              <div className="hanoi-peg-label">
                {pegIdx === 0 ? "A" : pegIdx === 1 ? "B" : "C"}
              </div>
            </div>
          ))}
        </div>

        {drag && (
          <div
            className="hanoi-ghost-disk"
            style={{
              left: drag.x,
              top: drag.y,
              width: `${60 + (drag.disk / numDisks) * 120}px`,
              backgroundColor: DISK_COLORS[(drag.disk - 1) % DISK_COLORS.length],
            }}
          >
            {numDisks <= 7 && <span className="hanoi-disk-num">{drag.disk}</span>}
          </div>
        )}
      </div>

      {selected !== null && (
        <div className="hanoi-hint">
          Disco {towers[selected][towers[selected].length - 1]} seleccionado — Haz clic en otra torre para moverlo
        </div>
      )}
    </div>
  );
}
