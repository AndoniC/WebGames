export function getWordLengthInDir(crosswordData, r, c, dir) {
  if (!crosswordData || !crosswordData.grid[r]?.[c] || crosswordData.grid[r][c].t !== 'w') return 0;
  let count = 1;
  if (dir === 'H') {
    let step = 1;
    while (c + step < crosswordData.cols && crosswordData.grid[r][c + step].t === 'w') { count++; step++; }
    step = 1;
    while (c - step >= 0 && crosswordData.grid[r][c - step].t === 'w') { count++; step++; }
  } else {
    let step = 1;
    while (r + step < crosswordData.rows && crosswordData.grid[r + step][c].t === 'w') { count++; step++; }
    step = 1;
    while (r - step >= 0 && crosswordData.grid[r - step][c].t === 'w') { count++; step++; }
  }
  return count;
}

export function isDirectionValidForCell(crosswordData, r, c, dir, strictClueCheck) {
  const len = getWordLengthInDir(crosswordData, r, c, dir);
  if (len < 2) return false;

  let totalClues = 0;
  let hasCluesInDir = false;

  for (let row = 0; row < crosswordData.rows; row++) {
    for (let col = 0; col < crosswordData.cols; col++) {
      const cell = crosswordData.grid[row][col];
      if (cell.t === 'b' && cell.clues?.length > 0) {
        totalClues += cell.clues.length;
        cell.clues.forEach(clue => {
          const isH = clue.textDir === 'h-right' || clue.textDir === 'h-left';
          const isV = clue.textDir === 'v-down' || clue.textDir === 'v-up';
          if (dir === 'H' && isH) hasCluesInDir = true;
          if (dir === 'V' && isV) hasCluesInDir = true;
        });
      }
    }
  }

  if (totalClues > 0 && !hasCluesInDir) return false;
  if (!strictClueCheck || totalClues === 0) return true;

  let startR = r, startC = c;
  if (dir === 'H') {
    while (startC > 0 && crosswordData.grid[r][startC - 1].t === 'w') startC--;
  } else {
    while (startR > 0 && crosswordData.grid[startR - 1][c].t === 'w') startR--;
  }

  const checkAdj = (br, bc, reqStartPos, reqDirs) => {
    if (br >= 0 && br < crosswordData.rows && bc >= 0 && bc < crosswordData.cols) {
      const bCell = crosswordData.grid[br][bc];
      if (bCell.t === 'b' && bCell.clues) {
        return bCell.clues.some(clue => clue.startPos === reqStartPos && reqDirs.includes(clue.textDir));
      }
    }
    return false;
  };

  if (dir === 'H') {
    if (checkAdj(startR, startC - 1, 'right', ['h-right', 'h-left'])) return true;
    if (checkAdj(startR, startC + 1, 'left', ['h-right', 'h-left'])) return true;
  } else {
    if (checkAdj(startR - 1, startC, 'bottom', ['v-down', 'v-up'])) return true;
    if (checkAdj(startR + 1, startC, 'top', ['v-down', 'v-up'])) return true;
  }

  return hasCluesInDir;
}

export function getNextWordStart(gridData, currentR, currentC) {
  const wordStarts = [];
  for (let r = 0; r < gridData.rows; r++) {
    for (let c = 0; c < gridData.cols; c++) {
      if (gridData.grid[r][c].t === 'w') {
        const isStart = c === 0 || gridData.grid[r][c - 1].t === 'b';
        if (isStart) wordStarts.push({ r, c });
      }
    }
  }
  if (wordStarts.length === 0) return null;
  return wordStarts.find(pos => pos.r > currentR || (pos.r === currentR && pos.c > currentC)) || wordStarts[0];
}

export function downloadJSON(data, filename) {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function deepClone(obj) {
  return JSON.parse(JSON.stringify(obj));
}
