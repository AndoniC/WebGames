import { useState, useRef, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { sampleCrossword, posNames, dirArrows, dirNames } from './sampleData';
import { isDirectionValidForCell, getNextWordStart, downloadJSON, deepClone } from './crosswordUtils';
import './crossword.css';

export default function CrosswordPage() {
  const [activeTab, setActiveTab] = useState('juego');

  // --- Game state ---
  const [gameData, setGameData] = useState(null);
  const [userGrid, setUserGrid] = useState([]);
  const [gameSelected, setGameSelected] = useState(null);
  const [gameDirection, setGameDirection] = useState('H');
  const [gameMultiSelection, setGameMultiSelection] = useState([]);

  // --- Editor state ---
  const [editorData, setEditorData] = useState(null);
  const [editorSelected, setEditorSelected] = useState(null);
  const [editorDirection, setEditorDirection] = useState('H');

  // --- Modal state ---
  const [activeModal, setActiveModal] = useState(null);
  const [modalPayload, setModalPayload] = useState(null);

  // --- Editor modal helpers ---
  const [editorTargetCell, setEditorTargetCell] = useState(null);
  const lastCluePrefs = useRef({ startPos: 'right', textDir: 'h-right' });

  // --- Viewport refs (bypass React for smooth pan/zoom) ---
  const gameGridRef = useRef(null);
  const editorGridRef = useRef(null);
  const gameView = useRef({ scale: 1, panX: 40, panY: 40 });
  const editorView = useRef({ scale: 1, panX: 40, panY: 40 });
  const panState = useRef({ active: false, mode: null, startX: 0, startY: 0 });

  // --- Stable refs for keyboard handler ---
  const stateRef = useRef({});
  stateRef.current = {
    activeTab, gameData, userGrid, gameSelected, gameDirection, gameMultiSelection,
    editorData, editorSelected, editorDirection, activeModal,
  };

  // ============================================================
  //  INIT
  // ============================================================
  useEffect(() => {
    const sample = deepClone(sampleCrossword);
    loadGameCrossword(sample);
    loadEditorCrossword(deepClone(sampleCrossword));
  }, []);

  // ============================================================
  //  VIEWPORT (zoom / pan)
  // ============================================================
  function updateTransform(mode) {
    const ref = mode === 'game' ? gameGridRef : editorGridRef;
    const v = mode === 'game' ? gameView : editorView;
    if (ref.current) {
      ref.current.style.transform = `translate(${v.current.panX}px, ${v.current.panY}px) scale(${v.current.scale})`;
    }
  }

  function handleWheel(e, mode) {
    e.preventDefault();
    const v = mode === 'game' ? gameView : editorView;
    const factor = e.deltaY < 0 ? 1.1 : 0.9;
    v.current.scale = Math.min(Math.max(0.4, v.current.scale * factor), 2.5);
    updateTransform(mode);
  }

  function handleViewportMouseDown(e, mode) {
    const vp = e.currentTarget;
    const isBackground = e.target === vp || e.target.classList.contains('grid-container');
    const isMiddleButton = e.button === 1;
    if (isBackground || isMiddleButton) {
      const v = mode === 'game' ? gameView : editorView;
      panState.current = {
        active: true,
        mode,
        startX: e.clientX - v.current.panX,
        startY: e.clientY - v.current.panY,
      };
      e.preventDefault();
    }
  }

  useEffect(() => {
    const onMove = (e) => {
      if (!panState.current.active) return;
      const v = panState.current.mode === 'game' ? gameView : editorView;
      v.current.panX = e.clientX - panState.current.startX;
      v.current.panY = e.clientY - panState.current.startY;
      updateTransform(panState.current.mode);
    };
    const onUp = () => { panState.current.active = false; };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
    return () => { window.removeEventListener('mousemove', onMove); window.removeEventListener('mouseup', onUp); };
  }, []);

  // ============================================================
  //  GAME LOGIC
  // ============================================================
  function loadGameCrossword(data, savedUserGrid) {
    data.type = data.type || 'letras';
    setGameData(data);
    setUserGrid(savedUserGrid || Array(data.rows).fill(null).map(() => Array(data.cols).fill('')));
    setGameSelected(null);
    setGameMultiSelection([]);
    setGameDirection('H');
    setTimeout(() => updateTransform('game'), 0);
  }

  function handleGameCellClick(e, r, c) {
    if (e.button === 1) return;
    e.stopPropagation();
    const gd = stateRef.current.gameData;

    if (e.ctrlKey) {
      const hasH = isDirectionValidForCell(gd, r, c, 'H', true);
      const hasV = isDirectionValidForCell(gd, r, c, 'V', true);
      let newDir = 'H';
      if (hasH && hasV) {
        const gs = stateRef.current.gameSelected;
        const gms = stateRef.current.gameMultiSelection;
        if (gs && gs.r === r && gs.c === c && gms.length > 0) {
          newDir = stateRef.current.gameDirection === 'H' ? 'V' : 'H';
        }
      } else if (hasV) {
        newDir = 'V';
      }
      setGameDirection(newDir);
      selectWordAt(gd, r, c, newDir, setGameMultiSelection);
      setGameSelected({ r, c });
      return;
    }

    setGameMultiSelection([]);
    const gs = stateRef.current.gameSelected;
    if (gs && gs.r === r && gs.c === c) {
      setGameSelected(null);
    } else {
      setGameSelected({ r, c });
      autoDirection(gd, r, c, true, setGameDirection);
    }
  }

  function handleBlackCellClick(e, cellData) {
    if (e.button === 1) return;
    e.stopPropagation();
  }

  function handleBlackCellDblClickGame(e, cellData) {
    e.stopPropagation();
    setModalPayload(cellData);
    setActiveModal('game-pista');
  }

  // ============================================================
  //  EDITOR LOGIC
  // ============================================================
  function loadEditorCrossword(data) {
    data.type = data.type || 'letras';
    setEditorData(data);
    setEditorSelected(null);
    setEditorDirection('H');
    setTimeout(() => updateTransform('editor'), 0);
  }

  function handleEditorCellClick(e, r, c) {
    if (e.button === 1) return;
    e.stopPropagation();
    const ed = stateRef.current.editorData;
    const cellData = ed.grid[r][c];

    if (e.ctrlKey) {
      const newEd = deepClone(ed);
      newEd.grid[r][c].t = 'b';
      if (!newEd.grid[r][c].clues) newEd.grid[r][c].clues = [];
      setEditorData(newEd);
      setEditorTargetCell({ r, c });
      setModalPayload({ r, c, clues: newEd.grid[r][c].clues || [] });
      setActiveModal('black-cell');
      return;
    }

    if (cellData.t !== 'w') return;
    const es = stateRef.current.editorSelected;
    if (es && es.r === r && es.c === c) {
      setEditorSelected(null);
    } else {
      setEditorSelected({ r, c });
      autoDirection(ed, r, c, false, setEditorDirection);
    }
  }

  function handleEditorCellDblClick(e, r, c) {
    e.stopPropagation();
    const ed = stateRef.current.editorData;
    if (!e.ctrlKey && ed.grid[r][c].t === 'w') {
      setEditorTargetCell({ r, c });
      setModalPayload({ value: ed.grid[r][c].v || '' });
      setActiveModal('white-cell');
    }
  }

  // ============================================================
  //  SHARED HELPERS
  // ============================================================
  function autoDirection(data, r, c, strict, setDir) {
    const hasH = isDirectionValidForCell(data, r, c, 'H', strict);
    const hasV = isDirectionValidForCell(data, r, c, 'V', strict);
    if (!hasH && hasV) setDir('V');
    else setDir('H');
  }

  function selectWordAt(data, r, c, dir, setMulti) {
    const cells = [];
    if (dir === 'H') {
      let startC = c, endC = c;
      while (startC > 0 && data.grid[r][startC - 1].t === 'w') startC--;
      while (endC < data.cols - 1 && data.grid[r][endC + 1].t === 'w') endC++;
      for (let i = startC; i <= endC; i++) cells.push({ r, c: i });
    } else {
      let startR = r, endR = r;
      while (startR > 0 && data.grid[startR - 1][c].t === 'w') startR--;
      while (endR < data.rows - 1 && data.grid[endR + 1][c].t === 'w') endR++;
      for (let i = startR; i <= endR; i++) cells.push({ r: i, c });
    }
    setMulti(cells);
  }

  function moveCursor(data, selected, dir, step) {
    if (!selected) return null;
    let nextR = selected.r, nextC = selected.c;
    if (dir === 'H') nextC += step; else nextR += step;
    if (nextR >= 0 && nextR < data.rows && nextC >= 0 && nextC < data.cols && data.grid[nextR][nextC].t === 'w') {
      return { r: nextR, c: nextC };
    }
    return null;
  }

  function moveCursorArrow(data, selected, arrowDir) {
    if (!selected) return null;
    let { r, c } = selected;
    if (arrowDir === 'ArrowRight') c++;
    else if (arrowDir === 'ArrowLeft') c--;
    else if (arrowDir === 'ArrowDown') r++;
    else if (arrowDir === 'ArrowUp') r--;
    if (r >= 0 && r < data.rows && c >= 0 && c < data.cols && data.grid[r][c].t === 'w') {
      return { r, c };
    }
    return null;
  }

  // ============================================================
  //  KEYBOARD
  // ============================================================
  useEffect(() => {
    const handler = (e) => {
      const s = stateRef.current;
      if (s.activeModal) {
        if (e.key === 'Escape') setActiveModal(null);
        return;
      }

      if (e.key === 'Escape') {
        if (s.activeTab === 'juego') { setGameSelected(null); setGameMultiSelection([]); }
        else { setEditorSelected(null); }
        return;
      }

      if (e.key === 'Tab') {
        e.preventDefault();
        if (s.activeTab === 'juego' && s.gameData) {
          const cr = s.gameSelected ? s.gameSelected.r : 0;
          const cc = s.gameSelected ? s.gameSelected.c : -1;
          const next = getNextWordStart(s.gameData, cr, cc);
          if (next) {
            setGameSelected({ r: next.r, c: next.c });
            setGameMultiSelection([]);
            autoDirection(s.gameData, next.r, next.c, true, setGameDirection);
          }
        } else if (s.activeTab === 'edicion' && s.editorData) {
          const cr = s.editorSelected ? s.editorSelected.r : 0;
          const cc = s.editorSelected ? s.editorSelected.c : -1;
          const next = getNextWordStart(s.editorData, cr, cc);
          if (next) {
            setEditorSelected({ r: next.r, c: next.c });
            autoDirection(s.editorData, next.r, next.c, false, setEditorDirection);
          }
        }
        return;
      }

      const ae = document.activeElement;
      if (ae && (ae.tagName === 'INPUT' || ae.tagName === 'SELECT' || ae.tagName === 'TEXTAREA')) return;

      // --- Shift toggles direction (both tabs) ---
      if (e.key === 'Shift') {
        if (s.activeTab === 'juego' && s.gameSelected && s.gameData) {
          const hasH = isDirectionValidForCell(s.gameData, s.gameSelected.r, s.gameSelected.c, 'H', true);
          const hasV = isDirectionValidForCell(s.gameData, s.gameSelected.r, s.gameSelected.c, 'V', true);
          if (hasH && hasV) setGameDirection(s.gameDirection === 'H' ? 'V' : 'H');
        } else if (s.activeTab === 'edicion' && s.editorSelected && s.editorData) {
          const hasH = isDirectionValidForCell(s.editorData, s.editorSelected.r, s.editorSelected.c, 'H', false);
          const hasV = isDirectionValidForCell(s.editorData, s.editorSelected.r, s.editorSelected.c, 'V', false);
          if (hasH && hasV) setEditorDirection(s.editorDirection === 'H' ? 'V' : 'H');
        }
        return;
      }

      // --- Arrow keys move between white cells (both tabs) ---
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key)) {
        e.preventDefault();
        if (s.activeTab === 'juego' && s.gameSelected && s.gameData) {
          const next = moveCursorArrow(s.gameData, s.gameSelected, e.key);
          if (next) {
            setGameSelected(next);
            setGameMultiSelection([]);
            autoDirection(s.gameData, next.r, next.c, true, setGameDirection);
          }
        } else if (s.activeTab === 'edicion' && s.editorSelected && s.editorData) {
          const next = moveCursorArrow(s.editorData, s.editorSelected, e.key);
          if (next) {
            setEditorSelected(next);
            autoDirection(s.editorData, next.r, next.c, false, setEditorDirection);
          }
        }
        return;
      }

      // --- GAME keyboard ---
      if (s.activeTab === 'juego') {
        if (!s.gameSelected && s.gameMultiSelection.length === 0) return;

        if (e.ctrlKey && e.key.toLowerCase() === 'c') {
          let text = '';
          if (s.gameMultiSelection.length > 0) text = s.gameMultiSelection.map(p => s.userGrid[p.r][p.c] || '_').join('');
          else if (s.gameSelected) text = s.userGrid[s.gameSelected.r][s.gameSelected.c] || '';
          navigator.clipboard.writeText(text);
          return;
        }

        if ((e.key === 'Backspace' || e.key === 'Delete') && s.gameMultiSelection.length > 0) {
          setUserGrid(prev => {
            const g = prev.map(row => [...row]);
            s.gameMultiSelection.forEach(pos => { g[pos.r][pos.c] = ''; });
            return g;
          });
          return;
        }

        if (!s.gameSelected) return;
        const { r, c } = s.gameSelected;

        if (e.key === 'Delete') {
          setUserGrid(prev => {
            const g = prev.map(row => [...row]);
            g[r][c] = '';
            return g;
          });
          return;
        }

        if (e.key === 'Backspace') {
          setUserGrid(prev => {
            const g = prev.map(row => [...row]);
            if (g[r][c] !== '') {
              g[r][c] = '';
            } else {
              const next = moveCursor(s.gameData, s.gameSelected, s.gameDirection, -1);
              if (next) { g[next.r][next.c] = ''; setGameSelected(next); }
            }
            return g;
          });
          return;
        }

        if (e.key.length === 1 && !e.ctrlKey && !e.altKey && !e.metaKey) {
          const char = e.key.toUpperCase();
          setUserGrid(prev => {
            const g = prev.map(row => [...row]);
            if (s.gameData.type === 'silabico') {
              g[r][c] = (g[r][c] || '') + char;
            } else {
              g[r][c] = char;
            }
            return g;
          });
          if (s.gameData.type !== 'silabico') {
            const next = moveCursor(s.gameData, s.gameSelected, s.gameDirection, 1);
            if (next) setGameSelected(next);
          }
          return;
        }

        if ((e.key === 'Enter' || e.key === ' ') && s.gameData.type === 'silabico') {
          const next = moveCursor(s.gameData, s.gameSelected, s.gameDirection, 1);
          if (next) setGameSelected(next);
          return;
        }
      }

      // --- EDITOR keyboard ---
      if (s.activeTab === 'edicion') {
        if (!s.editorSelected) return;
        const { r, c } = s.editorSelected;

        if (e.key === 'Delete') {
          setEditorData(prev => {
            const d = deepClone(prev);
            d.grid[r][c].v = '';
            return d;
          });
          return;
        }

        if (e.key === 'Backspace') {
          setEditorData(prev => {
            const d = deepClone(prev);
            if (d.grid[r][c].v && d.grid[r][c].v !== '') {
              d.grid[r][c].v = '';
            } else {
              const next = moveCursor(d, s.editorSelected, s.editorDirection, -1);
              if (next) { d.grid[next.r][next.c].v = ''; setEditorSelected(next); }
            }
            return d;
          });
          return;
        }

        if (e.key.length === 1 && !e.ctrlKey && !e.altKey && !e.metaKey) {
          const char = e.key.toUpperCase();
          setEditorData(prev => {
            const d = deepClone(prev);
            if (d.type === 'silabico') {
              d.grid[r][c].v = (d.grid[r][c].v || '') + char;
            } else {
              d.grid[r][c].v = char;
            }
            return d;
          });
          if (s.editorData.type !== 'silabico') {
            const next = moveCursor(s.editorData, s.editorSelected, s.editorDirection, 1);
            if (next) setEditorSelected(next);
          }
          return;
        }

        if ((e.key === 'Enter' || e.key === ' ') && s.editorData.type === 'silabico') {
          const next = moveCursor(s.editorData, s.editorSelected, s.editorDirection, 1);
          if (next) setEditorSelected(next);
        }
      }
    };

    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, []);

  // ============================================================
  //  GAME ACTIONS
  // ============================================================
  function loadRandom() {
    loadGameCrossword(deepClone(sampleCrossword));
  }

  function saveGameState() {
    if (!gameData) return;
    downloadJSON({ template: gameData, userGrid }, 'partida_crucigrama.json');
  }

  function clearAllGame() {
    if (!gameData) return;
    setUserGrid(Array(gameData.rows).fill(null).map(() => Array(gameData.cols).fill('')));
    setGameSelected(null);
    setGameMultiSelection([]);
  }

  function checkSolution() {
    if (!gameData) return;
    let totalWhite = 0, correct = 0;
    for (let r = 0; r < gameData.rows; r++) {
      for (let c = 0; c < gameData.cols; c++) {
        if (gameData.grid[r][c].t === 'w') {
          totalWhite++;
          const sol = (gameData.grid[r][c].v || '').trim().toUpperCase();
          const usr = (userGrid[r]?.[c] || '').trim().toUpperCase();
          if (sol !== '' && usr === sol) correct++;
        }
      }
    }
    const pct = totalWhite > 0 ? Math.round((correct / totalWhite) * 100) : 0;
    setModalPayload({ pct, correct, totalWhite });
    setActiveModal('check');
  }

  function solveCurrent() {
    if (!gameSelected || !gameData) return;
    const { r, c } = gameSelected;
    setUserGrid(prev => {
      const g = prev.map(row => [...row]);
      g[r][c] = gameData.grid[r][c].v || '';
      return g;
    });
  }

  function solveAll() {
    if (!gameData) return;
    setUserGrid(prev => {
      const g = prev.map(row => [...row]);
      for (let r = 0; r < gameData.rows; r++) {
        for (let c = 0; c < gameData.cols; c++) {
          if (gameData.grid[r][c].t === 'w') g[r][c] = gameData.grid[r][c].v || '';
        }
      }
      return g;
    });
  }

  function handleLoadFileGame(e) {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (evt) => {
      try {
        const json = JSON.parse(evt.target.result);
        if (json.template && json.userGrid) loadGameCrossword(json.template, json.userGrid);
        else loadGameCrossword(json);
      } catch { alert('JSON inválido.'); }
    };
    reader.readAsText(file);
    e.target.value = '';
  }

  // ============================================================
  //  EDITOR ACTIONS
  // ============================================================
  function openNewModal() {
    setModalPayload({ type: 'letras', cols: 12, rows: 12 });
    setActiveModal('nuevo');
  }

  function createNewCrossword(type, cols, rows) {
    const grid = [];
    for (let r = 0; r < rows; r++) {
      const row = [];
      for (let c = 0; c < cols; c++) row.push({ t: 'w', v: '' });
      grid.push(row);
    }
    loadEditorCrossword({ type, rows, cols, grid });
    setActiveModal(null);
  }

  function saveEditorTemplate() {
    if (!editorData) return;
    downloadJSON(editorData, 'crucigrama_plantilla.json');
  }

  function handleLoadFileEditor(e) {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (evt) => {
      try {
        const json = JSON.parse(evt.target.result);
        loadEditorCrossword(json.template || json);
      } catch { alert('JSON inválido.'); }
    };
    reader.readAsText(file);
    e.target.value = '';
  }

  function testCurrentInGame() {
    if (!editorData) return;
    loadGameCrossword(deepClone(editorData));
    setActiveTab('juego');
  }

  function saveBlackCellClues(clues) {
    if (!editorTargetCell) return;
    const { r, c } = editorTargetCell;
    setEditorData(prev => {
      const d = deepClone(prev);
      if (clues.length === 0) {
        d.grid[r][c] = { t: 'w', v: '' };
      } else {
        d.grid[r][c].t = 'b';
        d.grid[r][c].clues = clues;
        const last = clues[clues.length - 1];
        lastCluePrefs.current = { startPos: last.startPos, textDir: last.textDir };
      }
      return d;
    });
    setActiveModal(null);
  }

  function saveWhiteCellValue(val) {
    if (!editorTargetCell) return;
    const { r, c } = editorTargetCell;
    setEditorData(prev => {
      const d = deepClone(prev);
      d.grid[r][c] = { t: 'w', v: val.trim().toUpperCase() };
      return d;
    });
    setActiveModal(null);
  }

  // ============================================================
  //  RENDER: GRID
  // ============================================================
  function renderGrid(data, mode) {
    if (!data) return null;
    const isGame = mode === 'game';
    const selected = isGame ? gameSelected : editorSelected;
    const multiSel = isGame ? gameMultiSelection : [];

    const cells = [];
    for (let r = 0; r < data.rows; r++) {
      for (let c = 0; c < data.cols; c++) {
        const cellData = data.grid[r][c];
        const isBlack = cellData.t === 'b';
        const isSel = selected && selected.r === r && selected.c === c;
        const isMulti = multiSel.some(p => p.r === r && p.c === c);

        let className = `cell ${isBlack ? 'black' : 'white'}`;
        if (!isBlack && isSel) className += ' selected';
        if (!isBlack && isMulti) className += ' multi-selected';

        const arrows = getArrowsForCell(data, r, c);

        const tooltip = isBlack ? getBlackCellTooltip(cellData) : undefined;

        cells.push(
          <div
            key={`${r}-${c}`}
            className={className}
            data-r={r}
            data-c={c}
            title={tooltip}
            onMouseDown={(e) => {
              if (isBlack) {
                if (isGame) handleBlackCellClick(e, cellData);
                else handleEditorCellClick(e, r, c);
              } else {
                if (isGame) handleGameCellClick(e, r, c);
                else handleEditorCellClick(e, r, c);
              }
            }}
            onDoubleClick={
              isGame && isBlack ? (e) => handleBlackCellDblClickGame(e, cellData) :
              !isGame && !isBlack ? (e) => handleEditorCellDblClick(e, r, c) :
              undefined
            }
          >
            {isBlack ? renderBlackContent(cellData) : (
              <>
                <span style={{ fontSize: getCellFontSize(isGame ? (userGrid[r]?.[c] || '') : (cellData.v || '')) }}>
                  {isGame ? (userGrid[r]?.[c] || '') : (cellData.v || '')}
                </span>
                {isSel && <div className="cursor" />}
              </>
            )}
            {arrows}
          </div>
        );
      }
    }

    return (
      <div
        className="viewport"
        onWheel={(e) => handleWheel(e, mode)}
        onMouseDown={(e) => handleViewportMouseDown(e, mode)}
        onAuxClick={(e) => e.preventDefault()}
      >
        <div
          ref={isGame ? gameGridRef : editorGridRef}
          className="grid-container"
          style={{ gridTemplateColumns: `repeat(${data.cols}, 48px)` }}
        >
          {cells}
        </div>
      </div>
    );
  }

  function renderBlackContent(cellData) {
    if (cellData.clues?.length > 0) {
      return cellData.clues.map((clue, i) =>
        clue.text ? (
          <div key={i} className="clue-item">
            <span className="clue-text" title={clue.text}>{clue.text}</span>
          </div>
        ) : null
      );
    }
    return cellData.v || '';
  }

  function getArrowsForCell(data, r, c) {
    const infos = [];
    for (let br = 0; br < data.rows; br++) {
      for (let bc = 0; bc < data.cols; bc++) {
        const cell = data.grid[br][bc];
        if (cell.t !== 'b' || !cell.clues) continue;
        cell.clues.forEach((clue, ci) => {
          if (!clue.text) return;
          let tr = br, tc = bc;
          if (clue.startPos === 'right') tc++;
          else if (clue.startPos === 'left') tc--;
          else if (clue.startPos === 'top') tr--;
          else if (clue.startPos === 'bottom') tr++;
          if (tr === r && tc === c && data.grid[tr]?.[tc]?.t === 'w') {
            infos.push({
              key: `arrow-${br}-${bc}-${ci}`,
              pos: clue.startPos || 'right',
              textDir: clue.textDir,
              cat: clue.cat,
            });
          }
        });
      }
    }
    const groups = {};
    infos.forEach(info => {
      if (!groups[info.pos]) groups[info.pos] = [];
      groups[info.pos].push(info);
    });
    const arrows = [];
    Object.values(groups).forEach(items => {
      items.forEach((info, idx) => {
        const catClass = info.cat ? ` cat-${info.cat}` : '';
        let style;
        if (items.length > 1) {
          const pct = ((idx + 1) / (items.length + 1)) * 100;
          if (info.pos === 'right' || info.pos === 'left') {
            style = { top: `${pct}%`, transform: 'translateY(-50%)' };
          } else {
            style = { left: `${pct}%`, transform: 'translateX(-50%)' };
          }
        }
        arrows.push(
          <span key={info.key} className={`start-arrow pos-${info.pos}${catClass}`} style={style}>
            {dirArrows[info.textDir] || '\u27A1'}
          </span>
        );
      });
    });
    return arrows;
  }

  function getCellFontSize(text) {
    return text && text.length > 2 ? '13px' : '18px';
  }

  function getBlackCellTooltip(cellData) {
    if (cellData.clues?.length > 0) {
      const lines = cellData.clues
        .filter(c => c.text)
        .map(c => `${dirArrows[c.textDir] || '\u27A1'} ${c.text}${c.cat ? ` [${c.cat}]` : ''}`);
      return lines.length > 0 ? lines.join('\n') : undefined;
    }
    return undefined;
  }

  // ============================================================
  //  RENDER: DIRECTION PICKER (inline)
  // ============================================================
  function renderDirPicker(mode) {
    const data = mode === 'game' ? gameData : editorData;
    const sel = mode === 'game' ? gameSelected : editorSelected;
    const dir = mode === 'game' ? gameDirection : editorDirection;
    if (!data || !sel) return null;

    const hasH = isDirectionValidForCell(data, sel.r, sel.c, mode === 'game' ? 'H' : 'H', mode === 'game');
    const hasV = isDirectionValidForCell(data, sel.r, sel.c, mode === 'game' ? 'V' : 'V', mode === 'game');
    if (!(hasH && hasV)) return null;

    return (
      <span className="dir-picker-inline">
        <button
          className={dir === 'H' ? 'active' : ''}
          onMouseDown={(e) => { e.stopPropagation(); if (mode === 'game') setGameDirection('H'); else setEditorDirection('H'); }}
        >
          {'\u27A1'} Horiz.
        </button>
        <button
          className={dir === 'V' ? 'active' : ''}
          onMouseDown={(e) => { e.stopPropagation(); if (mode === 'game') setGameDirection('V'); else setEditorDirection('V'); }}
        >
          {'\u2B07'} Vert.
        </button>
      </span>
    );
  }

  // ============================================================
  //  RENDER: MODALS
  // ============================================================
  function renderModals() {
    if (!activeModal) return null;

    if (activeModal === 'game-pista') {
      const cell = modalPayload;
      return (
        <div className="modal" onClick={() => setActiveModal(null)}>
          <div className="modal-content modal-pista-game" onClick={(e) => e.stopPropagation()}>
            <h3>Pistas</h3>
            {cell?.clues?.length > 0 ? cell.clues.map((clue, i) => clue.text && (
              <div key={i} className={`pista-entry${clue.cat ? ` pista-cat-${clue.cat}` : ''}`}>
                <div className="pista-text">{clue.text}</div>
                <div className="pista-meta">
                  {dirArrows[clue.textDir] || '\u27A1'} {dirNames[clue.textDir] || 'Horizontal Derecha'}
                  {clue.cat && <span className={`cat-badge cat-badge-${clue.cat}`}>{clue.cat}</span>}
                </div>
              </div>
            )) : <p style={{ fontSize: '18px', color: '#6c757d' }}>{cell?.v || 'Casilla Negra'}</p>}
            <div className="modal-buttons" style={{ justifyContent: 'center' }}>
              <button className="btn-confirm" onClick={() => setActiveModal(null)}>Aceptar</button>
            </div>
          </div>
        </div>
      );
    }

    if (activeModal === 'check') {
      const { pct, correct, totalWhite } = modalPayload;
      return (
        <div className="modal" onClick={() => setActiveModal(null)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()} style={{ textAlign: 'center' }}>
            <h3>Resultado de la Comprobación</h3>
            <div style={{ fontSize: '42px', fontWeight: 'bold', color: '#007bff', margin: '15px 0' }}>{pct}%</div>
            <p style={{ fontSize: '16px', marginBottom: '10px' }}>Aciertos: <b>{correct}</b> de <b>{totalWhite}</b> casillas</p>
            <p style={{ color: '#6c757d', fontSize: '14px' }}>
              {pct === 100 ? 'Enhorabuena! Has resuelto todo el crucigrama correctamente.' : 'Sigue así! Revisa tus respuestas para alcanzar el 100%.'}
            </p>
            <div className="modal-buttons" style={{ justifyContent: 'center', marginTop: '15px' }}>
              <button className="btn-confirm" onClick={() => setActiveModal(null)}>Aceptar</button>
            </div>
          </div>
        </div>
      );
    }

    if (activeModal === 'nuevo') {
      return <NuevoModal payload={modalPayload} onCreate={createNewCrossword} onClose={() => setActiveModal(null)} />;
    }

    if (activeModal === 'black-cell') {
      return (
        <BlackCellModal
          payload={modalPayload}
          defaults={lastCluePrefs.current}
          onSave={saveBlackCellClues}
          onClose={() => setActiveModal(null)}
        />
      );
    }

    if (activeModal === 'white-cell') {
      return <WhiteCellModal payload={modalPayload} onSave={saveWhiteCellValue} onClose={() => setActiveModal(null)} />;
    }

    return null;
  }

  // ============================================================
  //  RENDER: MAIN
  // ============================================================
  return (
    <div className="crossword-page">
      <div className="top-bar">
        <Link to="/" className="back-link">← WebGames</Link>
        <div className="tabs">
          <button className={`tab-btn ${activeTab === 'juego' ? 'active' : ''}`} onClick={() => setActiveTab('juego')}>🎮 Juego</button>
          <button className={`tab-btn ${activeTab === 'edicion' ? 'active' : ''}`} onClick={() => setActiveTab('edicion')}>✏️ Edición</button>
        </div>
      </div>

      {/* GAME TAB */}
      <div className={`tab-content ${activeTab === 'juego' ? 'active' : ''}`}>
        <div className="toolbar">
          <button className="tb-default" onClick={loadRandom}><span className="tb-icon">🎲</span> Random</button>
          <input type="file" id="fileInputGame" accept=".json" style={{ display: 'none' }} onChange={handleLoadFileGame} />
          <label htmlFor="fileInputGame" className="btn-link"><span className="tb-icon">📂</span> Cargar</label>
          <span className="tb-sep" />
          <button className="tb-blue" onClick={saveGameState}><span className="tb-icon">💾</span> Guardar</button>
          <button className="tb-amber" onClick={checkSolution}><span className="tb-icon">✅</span> Comprobar</button>
          <span className="tb-sep" />
          <button className="tb-teal" onClick={solveCurrent}><span className="tb-icon">💡</span> Resolver actual</button>
          <button className="tb-teal" onClick={solveAll}><span className="tb-icon">🔮</span> Resolver todo</button>
          <button className="tb-red" onClick={clearAllGame}><span className="tb-icon">🗑️</span> Borrar todo</button>
          {renderDirPicker('game')}
          <span className="badge-info">Modo: {gameData?.type === 'silabico' ? 'Silábico' : 'Letras'}</span>
        </div>
        {renderGrid(gameData, 'game')}
      </div>

      {/* EDITOR TAB */}
      <div className={`tab-content ${activeTab === 'edicion' ? 'active' : ''}`}>
        <div className="toolbar">
          <button className="tb-blue" onClick={openNewModal}><span className="tb-icon">📝</span> Nuevo</button>
          <input type="file" id="fileInputEditor" accept=".json" style={{ display: 'none' }} onChange={handleLoadFileEditor} />
          <label htmlFor="fileInputEditor" className="btn-link"><span className="tb-icon">📂</span> Cargar</label>
          <button className="tb-amber" onClick={saveEditorTemplate}><span className="tb-icon">💾</span> Guardar JSON</button>
          <span className="tb-sep" />
          <button className="tb-purple" onClick={testCurrentInGame}><span className="tb-icon">▶️</span> Probar en Juego</button>
          {renderDirPicker('editor')}
          <span className="badge-info">
            Edición: {editorData ? `${editorData.cols}x${editorData.rows}` : ''} ({editorData?.type === 'silabico' ? 'Silábico' : 'Letras'})
          </span>
        </div>
        {renderGrid(editorData, 'editor')}
      </div>

      {renderModals()}
    </div>
  );
}

// ============================================================
//  MODAL COMPONENTS
// ============================================================

function NuevoModal({ payload, onCreate, onClose }) {
  const [type, setType] = useState(payload.type);
  const [cols, setCols] = useState(payload.cols);
  const [rows, setRows] = useState(payload.rows);

  return (
    <div className="modal">
      <div className="modal-content">
        <h3>Crear Nuevo Crucigrama</h3>
        <div className="form-group">
          <label>Tipo de Crucigrama:</label>
          <select value={type} onChange={(e) => setType(e.target.value)}>
            <option value="letras">Letras (1 letra por casilla)</option>
            <option value="silabico">Silábico (Sílabas por casilla)</option>
          </select>
        </div>
        <div className="form-row">
          <div className="form-group">
            <label>Escaques Horizontales:</label>
            <input type="number" value={cols} min="3" max="30" onChange={(e) => setCols(parseInt(e.target.value) || 12)} />
          </div>
          <div className="form-group">
            <label>Escaques Verticales:</label>
            <input type="number" value={rows} min="3" max="30" onChange={(e) => setRows(parseInt(e.target.value) || 12)} />
          </div>
        </div>
        <div className="modal-buttons">
          <button className="btn-cancel" onClick={onClose}>Cancelar</button>
          <button className="btn-confirm" onClick={() => onCreate(type, cols, rows)}>Crear Grid</button>
        </div>
      </div>
    </div>
  );
}

function BlackCellModal({ payload, defaults, onSave, onClose }) {
  const [clues, setClues] = useState(() => {
    const arr = [];
    for (let i = 0; i < 4; i++) {
      const existing = payload.clues?.[i];
      arr.push({
        text: existing?.text || '',
        startPos: existing?.startPos || defaults.startPos,
        textDir: existing?.textDir || defaults.textDir,
      });
    }
    return arr;
  });

  const inputRefs = useRef([]);

  useEffect(() => {
    setTimeout(() => inputRefs.current[0]?.focus(), 50);
  }, []);

  function updateClue(i, field, value) {
    setClues(prev => {
      const c = [...prev];
      c[i] = { ...c[i], [field]: value };
      return c;
    });
  }

  function handleKeyDown(e, i) {
    if (e.key === 'Enter') {
      e.preventDefault();
      if (i < 3) inputRefs.current[i + 1]?.focus();
      else handleSave();
    }
  }

  function handleSave() {
    const valid = clues.filter(c => c.text.trim() !== '').map(c => ({
      text: c.text.trim(),
      startPos: c.startPos,
      textDir: c.textDir,
    }));
    onSave(valid);
  }

  return (
    <div className="modal">
      <div className="modal-content">
        <h3>Definiciones Casilla Negra</h3>
        <p style={{ fontSize: '12px', color: '#6c757d', marginTop: '-8px' }}>
          Define hasta 4 pistas especificando la casilla inicial y el sentido de escritura.
        </p>
        {clues.map((clue, i) => (
          <div key={i} className="clue-input-row">
            <input
              ref={el => inputRefs.current[i] = el}
              type="text"
              placeholder={`Definición ${i + 1}`}
              value={clue.text}
              onChange={(e) => updateClue(i, 'text', e.target.value)}
              onKeyDown={(e) => handleKeyDown(e, i)}
            />
            <select value={clue.startPos} onChange={(e) => updateClue(i, 'startPos', e.target.value)}>
              <option value="right">Inicial: Derecha</option>
              <option value="left">Inicial: Izquierda</option>
              <option value="top">Inicial: Superior</option>
              <option value="bottom">Inicial: Inferior</option>
            </select>
            <select value={clue.textDir} onChange={(e) => updateClue(i, 'textDir', e.target.value)}>
              <option value="h-right">Horiz. Derecha ({'\u27A1'})</option>
              <option value="h-left">Horiz. Izquierda ({'\u2B05'})</option>
              <option value="v-down">Vert. Abajo ({'\u2B07'})</option>
              <option value="v-up">Vert. Arriba ({'\u2B06'})</option>
            </select>
          </div>
        ))}
        <div className="modal-buttons">
          <button className="btn-cancel" onClick={onClose}>Cancelar</button>
          <button className="btn-confirm" onClick={handleSave}>Guardar Casilla Negra</button>
        </div>
      </div>
    </div>
  );
}

function WhiteCellModal({ payload, onSave, onClose }) {
  const [value, setValue] = useState(payload.value);
  const inputRef = useRef(null);

  useEffect(() => {
    setTimeout(() => inputRef.current?.focus(), 50);
  }, []);

  return (
    <div className="modal">
      <div className="modal-content">
        <h3>Solución de Casilla</h3>
        <div className="form-group">
          <label>Texto Solución (Letra o Sílaba):</label>
          <input
            ref={inputRef}
            type="text"
            placeholder="Ej: A o CON"
            value={value}
            onChange={(e) => setValue(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter') onSave(value); }}
          />
        </div>
        <div className="modal-buttons">
          <button className="btn-cancel" onClick={onClose}>Cancelar</button>
          <button className="btn-confirm" onClick={() => onSave(value)}>Guardar Solución</button>
        </div>
      </div>
    </div>
  );
}
