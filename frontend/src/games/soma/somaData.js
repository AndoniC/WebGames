export const SOMA_PIECES = [
  { id: 0, name: 'V', label: 'V (tricubo)', color: '#e74c3c',
    cubes: [[0,0,0],[1,0,0],[0,1,0]] },
  { id: 1, name: 'L', label: 'L', color: '#3498db',
    cubes: [[0,0,0],[1,0,0],[2,0,0],[2,1,0]] },
  { id: 2, name: 'T', label: 'T', color: '#2ecc71',
    cubes: [[0,0,0],[1,0,0],[2,0,0],[1,1,0]] },
  { id: 3, name: 'S', label: 'S / Z', color: '#f1c40f',
    cubes: [[0,0,0],[1,0,0],[1,1,0],[2,1,0]] },
  { id: 4, name: 'A', label: 'A (tornillo izq.)', color: '#9b59b6',
    cubes: [[0,0,0],[1,0,0],[1,1,0],[1,1,1]] },
  { id: 5, name: 'B', label: 'B (tornillo der.)', color: '#1abc9c',
    cubes: [[0,0,0],[1,0,0],[1,0,1],[1,1,1]] },
  { id: 6, name: 'P', label: 'P (trípode)', color: '#e67e22',
    cubes: [[0,0,0],[1,0,0],[0,1,0],[0,0,1]] },
];

function genBox(sx, sy, sz) {
  const cells = [];
  for (let x = 0; x < sx; x++)
    for (let y = 0; y < sy; y++)
      for (let z = 0; z < sz; z++)
        cells.push([x, y, z]);
  return cells;
}

export const PUZZLES = [
  {
    name: 'Cubo 3\u00d73\u00d73',
    desc: 'El puzzle cl\u00e1sico \u2014 240 soluciones',
    cells: genBox(3, 3, 3),
  },
  {
    name: 'Escalera',
    desc: 'Escalera de 4 pelda\u00f1os',
    cells: [
      ...genRange(3, 1, 3, 0),
      ...genRange(3, 1, 3, 1),
      ...genRange(3, 1, 2, 2),
      ...genRange(3, 1, 1, 3),
    ],
  },
  {
    name: 'Torre',
    desc: 'Base ancha y columna central',
    cells: [
      ...genRange(3, 1, 3, 0),
      ...genRange(3, 1, 3, 1),
      ...[0,1,2].map(z => [1, 2, z]),
      ...[0,1,2].map(z => [1, 3, z]),
      ...[0,1,2].map(z => [1, 4, z]),
    ],
  },
  {
    name: 'Sof\u00e1',
    desc: 'Un sof\u00e1 con respaldo y reposabrazos',
    cells: [
      ...genRange(5, 1, 3, 0),
      ...[0,1,2,3,4].map(x => [x, 1, 0]),
      ...[0,1,2,3,4].map(x => [x, 2, 0]),
      [0, 1, 2], [4, 1, 2],
    ],
  },
];

function genRange(sx, stepX, sz, y) {
  const cells = [];
  for (let x = 0; x < sx; x += stepX)
    for (let z = 0; z < sz; z++)
      cells.push([x, y, z]);
  return cells;
}

export function rotateCubes(cubes, axis) {
  return cubes.map(([x, y, z]) => {
    if (axis === 'X') return [x, -z, y];
    if (axis === 'Y') return [z, y, -x];
    return [-y, x, z];
  });
}

export function normalizeCubes(cubes) {
  const minX = Math.min(...cubes.map(c => c[0]));
  const minY = Math.min(...cubes.map(c => c[1]));
  const minZ = Math.min(...cubes.map(c => c[2]));
  return cubes.map(([x, y, z]) => [x - minX, y - minY, z - minZ]);
}

export function cubeKey(x, y, z) {
  return `${x},${y},${z}`;
}

export function pieceBounds(cubes) {
  let maxX = 0, maxY = 0, maxZ = 0;
  cubes.forEach(([x, y, z]) => {
    if (x > maxX) maxX = x;
    if (y > maxY) maxY = y;
    if (z > maxZ) maxZ = z;
  });
  return { maxX, maxY, maxZ };
}
