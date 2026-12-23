import { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { Canvas, useThree } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import * as THREE from 'three';
import { SOMA_PIECES, PUZZLES, rotateCubes, normalizeCubes, cubeKey, pieceBounds } from './somaData';
import './soma.css';

function UnitCube({ position, color, opacity = 1, wireframe = false, onClick }) {
  return (
    <mesh position={position} onClick={onClick}>
      <boxGeometry args={[0.94, 0.94, 0.94]} />
      <meshStandardMaterial
        color={color}
        transparent={opacity < 1}
        opacity={opacity}
        wireframe={wireframe}
        depthWrite={opacity >= 1}
      />
      {!wireframe && opacity >= 0.8 && (
        <lineSegments>
          <edgesGeometry args={[new THREE.BoxGeometry(0.94, 0.94, 0.94)]} />
          <lineBasicMaterial color="#000" opacity={0.3} transparent />
        </lineSegments>
      )}
    </mesh>
  );
}

function TargetOutline({ cells, grid }) {
  return cells.map(([x, y, z]) => {
    const k = cubeKey(x, y, z);
    if (grid[k] != null) return null;
    return (
      <UnitCube key={k} position={[x, y, z]} color="#ffffff" opacity={0.06} />
    );
  });
}

function GridLines({ cells }) {
  const bounds = useMemo(() => {
    let mx = 0, my = 0, mz = 0;
    cells.forEach(([x, y, z]) => {
      if (x + 1 > mx) mx = x + 1;
      if (y + 1 > my) my = y + 1;
      if (z + 1 > mz) mz = z + 1;
    });
    return { mx, my, mz };
  }, [cells]);

  const points = useMemo(() => {
    const pts = [];
    const { mx, my, mz } = bounds;
    const off = -0.5;
    for (let x = 0; x <= mx; x++) for (let z = 0; z <= mz; z++) {
      pts.push(new THREE.Vector3(x + off, off, z + off));
      pts.push(new THREE.Vector3(x + off, my + off, z + off));
    }
    for (let x = 0; x <= mx; x++) for (let y = 0; y <= my; y++) {
      pts.push(new THREE.Vector3(x + off, y + off, off));
      pts.push(new THREE.Vector3(x + off, y + off, mz + off));
    }
    for (let y = 0; y <= my; y++) for (let z = 0; z <= mz; z++) {
      pts.push(new THREE.Vector3(off, y + off, z + off));
      pts.push(new THREE.Vector3(mx + off, y + off, z + off));
    }
    return pts;
  }, [bounds]);

  const geo = useMemo(() => {
    const g = new THREE.BufferGeometry().setFromPoints(points);
    return g;
  }, [points]);

  return (
    <lineSegments geometry={geo}>
      <lineBasicMaterial color="#4a5568" opacity={0.3} transparent />
    </lineSegments>
  );
}

function PlacedPieces({ placedPieces, onRemove }) {
  return placedPieces.map(pp => (
    pp.absoluteCubes.map(([x, y, z], i) => (
      <UnitCube
        key={`placed-${pp.pieceIdx}-${i}`}
        position={[x, y, z]}
        color={SOMA_PIECES[pp.pieceIdx].color}
        opacity={0.92}
        onClick={(e) => { e.stopPropagation(); if (e.altKey) onRemove(pp.pieceIdx); }}
      />
    ))
  ));
}

function GhostPiece({ cubes, pos, color, valid }) {
  if (!cubes) return null;
  return cubes.map(([x, y, z], i) => (
    <UnitCube
      key={`ghost-${i}`}
      position={[x + pos[0], y + pos[1], z + pos[2]]}
      color={valid ? color : '#ff0000'}
      opacity={0.4}
    />
  ));
}

function AxisLabels({ size }) {
  return null;
}

function SomaScene({ puzzle, placedPieces, ghostCubes, ghostPos, selectedPiece, grid, ghostValid, onRemovePiece }) {
  const center = useMemo(() => {
    const cells = puzzle.cells;
    let cx = 0, cy = 0, cz = 0;
    cells.forEach(([x, y, z]) => { cx += x; cy += y; cz += z; });
    const n = cells.length;
    return [cx / n, cy / n, cz / n];
  }, [puzzle]);

  return (
    <>
      <ambientLight intensity={0.6} />
      <directionalLight position={[8, 12, 8]} intensity={0.9} />
      <directionalLight position={[-5, 5, -5]} intensity={0.3} />
      <group position={[-center[0], -center[1], -center[2]]}>
        <GridLines cells={puzzle.cells} />
        <TargetOutline cells={puzzle.cells} grid={grid} />
        <PlacedPieces placedPieces={placedPieces} onRemove={onRemovePiece} />
        <GhostPiece
          cubes={ghostCubes}
          pos={ghostPos}
          color={selectedPiece != null ? SOMA_PIECES[selectedPiece].color : '#fff'}
          valid={ghostValid}
        />
      </group>
    </>
  );
}

function PiecePreview({ piece }) {
  const cubes = piece.cubes;
  const { maxX, maxY, maxZ } = pieceBounds(cubes);
  const sx = maxX + 1, sy = maxY + 1, sz = maxZ + 1;
  const size = 44;
  const cellW = size / Math.max(sx + sz * 0.4, 2.5);
  const cellH = cellW;
  const ofsX = 4;
  const ofsY = size - 4;

  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
      {cubes.map(([x, y, z], i) => {
        const px = ofsX + (x + z * 0.4) * cellW;
        const py = ofsY - (y + z * 0.3) * cellH;
        return (
          <rect key={i} x={px} y={py - cellH} width={cellW * 0.9} height={cellH * 0.9}
            rx={2} fill={piece.color} opacity={0.9} stroke="#000" strokeWidth={0.5} />
        );
      })}
    </svg>
  );
}

export default function SomaPage() {
  const [puzzleIdx, setPuzzleIdx] = useState(0);
  const [selectedPiece, setSelectedPiece] = useState(null);
  const [placedPieces, setPlacedPieces] = useState([]);
  const [ghostCubes, setGhostCubes] = useState(null);
  const [ghostPos, setGhostPos] = useState([0, 0, 0]);
  const [won, setWon] = useState(false);
  const [message, setMessage] = useState('Selecciona una pieza y col\u00f3cala en el cubo');

  const stateRef = useRef({});
  stateRef.current = { puzzleIdx, selectedPiece, placedPieces, ghostCubes, ghostPos, won };

  const puzzle = PUZZLES[puzzleIdx];

  const grid = useMemo(() => {
    const g = {};
    placedPieces.forEach(pp => {
      pp.absoluteCubes.forEach(([x, y, z]) => {
        g[cubeKey(x, y, z)] = pp.pieceIdx;
      });
    });
    return g;
  }, [placedPieces]);

  const placedSet = useMemo(() => new Set(placedPieces.map(p => p.pieceIdx)), [placedPieces]);

  const ghostValid = useMemo(() => {
    if (selectedPiece == null || !ghostCubes) return false;
    const abs = ghostCubes.map(([x, y, z]) => [x + ghostPos[0], y + ghostPos[1], z + ghostPos[2]]);
    return abs.every(([x, y, z]) => {
      if (!puzzle.cells.some(([px, py, pz]) => px === x && py === y && pz === z)) return false;
      if (grid[cubeKey(x, y, z)] != null) return false;
      return true;
    });
  }, [selectedPiece, ghostCubes, ghostPos, puzzle, grid]);

  function selectPiece(idx) {
    if (placedSet.has(idx)) {
      removePiece(idx);
      return;
    }
    setSelectedPiece(idx);
    setGhostCubes([...SOMA_PIECES[idx].cubes.map(c => [...c])]);
    setGhostPos([0, 0, 0]);
    setMessage(`Pieza ${SOMA_PIECES[idx].name}: Flechas=mover, X/Y/Z=rotar, Espacio=colocar`);
  }

  function rotatePiece(axis) {
    setGhostCubes(prev => {
      if (!prev) return prev;
      return normalizeCubes(rotateCubes(prev, axis));
    });
  }

  function moveGhost(dx, dy, dz) {
    setGhostPos(prev => [prev[0] + dx, prev[1] + dy, prev[2] + dz]);
  }

  function placePiece() {
    const s = stateRef.current;
    if (s.selectedPiece == null || !s.ghostCubes) return;
    const abs = s.ghostCubes.map(([x, y, z]) => [x + s.ghostPos[0], y + s.ghostPos[1], z + s.ghostPos[2]]);
    const valid = abs.every(([x, y, z]) => {
      if (!PUZZLES[s.puzzleIdx].cells.some(([px, py, pz]) => px === x && py === y && pz === z)) return false;
      const existing = {};
      s.placedPieces.forEach(pp => pp.absoluteCubes.forEach(([ax, ay, az]) => { existing[cubeKey(ax, ay, az)] = true; }));
      if (existing[cubeKey(x, y, z)]) return false;
      return true;
    });
    if (!valid) {
      setMessage('Posici\u00f3n inv\u00e1lida: fuera del objetivo o solapamiento');
      return;
    }
    const newPlaced = [...s.placedPieces, { pieceIdx: s.selectedPiece, absoluteCubes: abs }];
    setPlacedPieces(newPlaced);
    setSelectedPiece(null);
    setGhostCubes(null);

    const filled = new Set();
    newPlaced.forEach(pp => pp.absoluteCubes.forEach(([x, y, z]) => filled.add(cubeKey(x, y, z))));
    const target = PUZZLES[s.puzzleIdx].cells;
    if (target.every(([x, y, z]) => filled.has(cubeKey(x, y, z)))) {
      setWon(true);
      setMessage('\u00a1Felicidades! \u00a1Has completado el puzzle!');
    } else {
      const remaining = 7 - newPlaced.length;
      setMessage(`Pieza colocada. Quedan ${remaining} pieza${remaining !== 1 ? 's' : ''}`);
    }
  }

  function removePiece(pieceIdx) {
    setPlacedPieces(prev => prev.filter(p => p.pieceIdx !== pieceIdx));
    setWon(false);
    setMessage(`Pieza ${SOMA_PIECES[pieceIdx].name} retirada`);
  }

  function resetPuzzle() {
    setPlacedPieces([]);
    setSelectedPiece(null);
    setGhostCubes(null);
    setGhostPos([0, 0, 0]);
    setWon(false);
    setMessage('Puzzle reiniciado');
  }

  function changePuzzle(idx) {
    setPuzzleIdx(idx);
    resetPuzzle();
    setMessage(`Puzzle: ${PUZZLES[idx].name}`);
  }

  useEffect(() => {
    const handler = (e) => {
      const s = stateRef.current;
      if (s.selectedPiece == null) {
        if (e.key >= '1' && e.key <= '7') {
          const idx = parseInt(e.key) - 1;
          selectPiece(idx);
          e.preventDefault();
        }
        return;
      }

      const ae = document.activeElement;
      if (ae && (ae.tagName === 'INPUT' || ae.tagName === 'SELECT' || ae.tagName === 'TEXTAREA')) return;

      switch (e.key) {
        case 'ArrowRight': moveGhost(1, 0, 0); e.preventDefault(); break;
        case 'ArrowLeft': moveGhost(-1, 0, 0); e.preventDefault(); break;
        case 'ArrowUp': moveGhost(0, 0, -1); e.preventDefault(); break;
        case 'ArrowDown': moveGhost(0, 0, 1); e.preventDefault(); break;
        case 'PageUp': moveGhost(0, 1, 0); e.preventDefault(); break;
        case 'PageDown': moveGhost(0, -1, 0); e.preventDefault(); break;
        case 'x': case 'X': rotatePiece('X'); e.preventDefault(); break;
        case 'y': case 'Y': rotatePiece('Y'); e.preventDefault(); break;
        case 'z': case 'Z': rotatePiece('Z'); e.preventDefault(); break;
        case ' ': placePiece(); e.preventDefault(); break;
        case 'Escape':
          setSelectedPiece(null);
          setGhostCubes(null);
          setMessage('Pieza deseleccionada');
          e.preventDefault();
          break;
        default:
          if (e.key >= '1' && e.key <= '7') {
            const idx = parseInt(e.key) - 1;
            selectPiece(idx);
            e.preventDefault();
          }
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, []);

  return (
    <div className="soma-page">
      <div className="soma-topbar">
        <Link to="/" className="back-link">{'\u2190'} WebGames</Link>
        <h2>Cubo Soma</h2>
        <select value={puzzleIdx} onChange={(e) => changePuzzle(Number(e.target.value))}>
          {PUZZLES.map((p, i) => <option key={i} value={i}>{p.name}</option>)}
        </select>
        <button className="btn-reset" onClick={resetPuzzle}>Reiniciar</button>
      </div>

      <div className="soma-layout">
        <div className="piece-panel">
          <h3>Piezas</h3>
          {SOMA_PIECES.map((piece, i) => {
            const placed = placedSet.has(i);
            const sel = selectedPiece === i;
            return (
              <div
                key={i}
                className={`piece-card${sel ? ' selected' : ''}${placed ? ' placed' : ''}`}
                onClick={() => selectPiece(i)}
                style={{ '--piece-color': piece.color }}
              >
                <PiecePreview piece={piece} />
                <div className="piece-info">
                  <span className="piece-name">{piece.name}</span>
                  <span className="piece-label">{piece.label}</span>
                </div>
                <span className="piece-num">{i + 1}</span>
                {placed && <span className="piece-check">{'\u2714'}</span>}
              </div>
            );
          })}
        </div>

        <div className="scene-container">
          <Canvas camera={{ position: [5, 5, 5], fov: 50 }} gl={{ antialias: true }}>
            <color attach="background" args={['#0d1117']} />
            <OrbitControls enablePan={true} enableDamping dampingFactor={0.1} />
            <SomaScene
              puzzle={puzzle}
              placedPieces={placedPieces}
              ghostCubes={ghostCubes}
              ghostPos={ghostPos}
              selectedPiece={selectedPiece}
              grid={grid}
              ghostValid={ghostValid}
              onRemovePiece={removePiece}
            />
          </Canvas>
          <div className={`soma-message${won ? ' won' : ''}`}>{message}</div>
        </div>

        <div className="controls-panel">
          <h3>Controles</h3>
          <div className="control-section">
            <h4>Mover pieza</h4>
            <div className="control-row"><kbd>{'\u2190'}</kbd><kbd>{'\u2192'}</kbd> Eje X</div>
            <div className="control-row"><kbd>{'\u2191'}</kbd><kbd>{'\u2193'}</kbd> Eje Z</div>
            <div className="control-row"><kbd>RePag</kbd><kbd>AvPag</kbd> Eje Y</div>
          </div>
          <div className="control-section">
            <h4>Rotar pieza</h4>
            <div className="control-row"><kbd>X</kbd> Eje X</div>
            <div className="control-row"><kbd>Y</kbd> Eje Y</div>
            <div className="control-row"><kbd>Z</kbd> Eje Z</div>
          </div>
          <div className="control-section">
            <h4>Acciones</h4>
            <div className="control-row"><kbd>Espacio</kbd> Colocar</div>
            <div className="control-row"><kbd>Esc</kbd> Deseleccionar</div>
            <div className="control-row"><kbd>1</kbd>-<kbd>7</kbd> Seleccionar</div>
            <div className="control-row"><kbd>Alt</kbd>+Click = retirar</div>
          </div>
          <div className="control-section">
            <h4>C\u00e1mara</h4>
            <div className="control-row">Arrastrar: Orbitar</div>
            <div className="control-row">Scroll: Zoom</div>
          </div>
          <div className="puzzle-info">
            <h4>{puzzle.name}</h4>
            <p>{puzzle.desc}</p>
            <p>Celdas: {puzzle.cells.length} | Piezas: {placedPieces.length}/7</p>
          </div>
        </div>
      </div>

      {won && (
        <div className="won-overlay" onClick={() => setWon(false)}>
          <div className="won-content">
            <h2>{'\u{1F389}'} \u00a1Puzzle Completado!</h2>
            <p>Has resuelto {puzzle.name} con las 7 piezas del Cubo Soma</p>
            <button onClick={(e) => { e.stopPropagation(); resetPuzzle(); }}>Jugar de nuevo</button>
            <button onClick={(e) => { e.stopPropagation(); setWon(false); }}>Cerrar</button>
          </div>
        </div>
      )}
    </div>
  );
}
