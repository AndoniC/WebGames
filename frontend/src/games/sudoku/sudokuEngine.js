export function getSudokuParams(size) {
  if (size === 4) return { n: 4, boxR: 2, boxC: 2 };
  if (size === 9) return { n: 9, boxR: 3, boxC: 3 };
  if (size === 16) return { n: 16, boxR: 4, boxC: 4 };
  return { n: 9, boxR: 3, boxC: 3 };
}

function shuffle(arr) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function isValid(grid, row, col, num, n, boxR, boxC) {
  for (let c = 0; c < n; c++) if (grid[row][c] === num) return false;
  for (let r = 0; r < n; r++) if (grid[r][col] === num) return false;
  const br = Math.floor(row / boxR) * boxR;
  const bc = Math.floor(col / boxC) * boxC;
  for (let r = br; r < br + boxR; r++)
    for (let c = bc; c < bc + boxC; c++)
      if (grid[r][c] === num) return false;
  return true;
}

function solveSudoku(grid, n, boxR, boxC, maxSolutions = 1) {
  const empty = [];
  for (let r = 0; r < n; r++)
    for (let c = 0; c < n; c++)
      if (grid[r][c] === 0) empty.push([r, c]);

  let count = 0;
  function solve(idx) {
    if (idx === empty.length) { count++; return count >= maxSolutions; }
    const [r, c] = empty[idx];
    const nums = [];
    for (let v = 1; v <= n; v++) nums.push(v);
    shuffle(nums);
    for (const v of nums) {
      if (isValid(grid, r, c, v, n, boxR, boxC)) {
        grid[r][c] = v;
        if (solve(idx + 1)) return true;
        grid[r][c] = 0;
      }
    }
    return false;
  }
  solve(0);
  return count;
}

function generateFilled(n, boxR, boxC) {
  const grid = Array.from({ length: n }, () => Array(n).fill(0));
  for (let b = 0; b < n; b += boxR) {
    const nums = shuffle(Array.from({ length: n }, (_, i) => i + 1));
    let idx = 0;
    for (let r = b; r < b + boxR && r < n; r++)
      for (let c = b; c < b + boxC && c < n; c++)
        grid[r][c] = nums[idx++];
  }
  solveSudoku(grid, n, boxR, boxC);
  return grid;
}

function difficultyClues(n, difficulty) {
  const total = n * n;
  const ratios = { easy: 0.55, medium: 0.42, hard: 0.33, expert: 0.26 };
  const ratio = ratios[difficulty] || 0.42;
  return Math.round(total * ratio);
}

export function generatePuzzle(size, difficulty) {
  const { n, boxR, boxC } = getSudokuParams(size);
  const solution = generateFilled(n, boxR, boxC);
  const puzzle = solution.map(r => [...r]);
  const clueCount = difficultyClues(n, difficulty);
  const toRemove = n * n - clueCount;

  const positions = shuffle(
    Array.from({ length: n * n }, (_, i) => [Math.floor(i / n), i % n])
  );

  let removed = 0;
  for (const [r, c] of positions) {
    if (removed >= toRemove) break;
    const backup = puzzle[r][c];
    puzzle[r][c] = 0;

    const test = puzzle.map(row => [...row]);
    let solutions = 0;
    const empties = [];
    for (let rr = 0; rr < n; rr++)
      for (let cc = 0; cc < n; cc++)
        if (test[rr][cc] === 0) empties.push([rr, cc]);

    function countSolve(idx) {
      if (idx === empties.length) { solutions++; return solutions >= 2; }
      const [er, ec] = empties[idx];
      for (let v = 1; v <= n; v++) {
        if (isValid(test, er, ec, v, n, boxR, boxC)) {
          test[er][ec] = v;
          if (countSolve(idx + 1)) return true;
          test[er][ec] = 0;
        }
      }
      return false;
    }
    countSolve(0);

    if (solutions === 1) {
      removed++;
    } else {
      puzzle[r][c] = backup;
    }
  }

  return { puzzle, solution, size: n, boxR, boxC };
}

export function solvePuzzle(puzzle, size) {
  const { n, boxR, boxC } = getSudokuParams(size);
  const grid = puzzle.map(r => [...r]);
  solveSudoku(grid, n, boxR, boxC);
  return grid;
}

export function checkErrors(grid, solution, n) {
  const errors = [];
  for (let r = 0; r < n; r++)
    for (let c = 0; c < n; c++)
      if (grid[r][c] !== 0 && grid[r][c] !== solution[r][c])
        errors.push(`${r}-${c}`);
  return new Set(errors);
}
