// Flatten a JSON array of objects into one CSV table.
// Reads /input/<id>.in, writes /output/<id>.out (or the MAKEFUN_* dirs).

// The run is a few milliseconds of work: compiling it with TurboFan costs more
// than it saves, the young generation is let grow at once (JSON.parse makes
// many objects) and the GC runs on this thread. The flags are set through the
// v8 binding, which costs far less to reach than require('v8') (with
// require('v8') in its place if the binding is ever missing).
{
  const flags = '--no-opt --semi-space-growth-factor=8 --single-threaded-gc';
  process.noDeprecation = true;
  let v8 = null;
  try {
    v8 = process.binding('v8');
  } catch (e) {}
  if (v8 === null || typeof v8.setFlagsFromString !== 'function') v8 = require('v8');
  v8.setFlagsFromString(flags);
}
const fs = require('fs');

const inDir = process.env.MAKEFUN_INPUT_DIR || '/input';
const outDir = process.env.MAKEFUN_OUTPUT_DIR || '/output';

const NEEDS_QUOTES = /[",\n\r]/;
const QUOTE = /"/g;

function csvField(s) {
  return NEEDS_QUOTES.test(s) ? '"' + s.replace(QUOTE, '""') + '"' : s;
}

// Column ids by dotted name; a dotted key and a nested path that spell the
// same name share one id. A trie of keys caches each path's id.
let idByName;
let names;
// Every cell of every row, in row order: its column id and its text.
let cellCol = new Int32Array(1 << 16);
let cellText = [];
let nCells = 0;

function newNode(name) {
  return { name, col: -1, kids: new Map() };
}

function columnOf(node) {
  let id = idByName.get(node.name);
  if (id === undefined) {
    id = names.length;
    names.push(node.name);
    idByName.set(node.name, id);
  }
  node.col = id;
  return id;
}

function walk(obj, node, root) {
  for (const key in obj) {
    const v = obj[key];
    let child = node.kids.get(key);
    if (child === undefined) {
      child = newNode(node === root ? key : node.name + '.' + key);
      node.kids.set(key, child);
    }
    let cell;
    if (typeof v === 'string') cell = csvField(v);
    else if (typeof v === 'number') cell = '' + v;
    else if (v === null) cell = '';
    else if (typeof v === 'boolean') cell = v ? 'true' : 'false';
    else if (Array.isArray(v)) cell = csvField(JSON.stringify(v));
    else {
      walk(v, child, root);
      continue;
    }
    if (nCells === cellCol.length) {
      const bigger = new Int32Array(nCells * 2);
      bigger.set(cellCol);
      cellCol = bigger;
    }
    cellCol[nCells] = child.col >= 0 ? child.col : columnOf(child);
    cellText.push(cell);
    nCells++;
  }
}

function flatten(rows) {
  idByName = new Map();
  names = [];
  cellText = [];
  nCells = 0;
  const root = newNode('');
  const R = rows.length;
  const rowEnd = new Int32Array(R);
  for (let r = 0; r < R; r++) {
    walk(rows[r], root, root);
    rowEnd[r] = nCells;
  }

  // Header order: JavaScript's default sort (UTF-16 code units).
  const C = names.length;
  const order = names.map((_, i) => i).sort((a, b) => (names[a] < names[b] ? -1 : names[a] > names[b] ? 1 : 0));
  const rank = new Int32Array(C);
  const header = new Array(C);
  for (let p = 0; p < C; p++) {
    rank[order[p]] = p;
    header[p] = csvField(names[order[p]]);
  }
  // From here on a cell's column is its place in the line.
  for (let i = 0; i < nCells; i++) cellCol[i] = rank[cellCol[i]];

  // A row with many cells for the width fills one reused line of C cells and
  // joins it; a sparse row sorts its cells and writes the comma runs between.
  const parts = new Array(R + 1);
  parts[0] = header.join(',');
  const line = new Array(C).fill('');
  const commas = C > 0 ? ','.repeat(C - 1) : '';
  let maxK = 1;
  let prev = 0;
  for (let r = 0; r < R; r++) {
    if (rowEnd[r] - prev > maxK) maxK = rowEnd[r] - prev;
    prev = rowEnd[r];
  }
  const rk = new Int32Array(maxK);
  const ix = new Int32Array(maxK);
  let start = 0;
  for (let r = 0; r < R; r++) {
    const end = rowEnd[r];
    const k = end - start;
    if (C <= 16 * k) {
      for (let i = start; i < end; i++) line[cellCol[i]] = cellText[i];
      parts[r + 1] = line.join(',');
      for (let i = start; i < end; i++) line[cellCol[i]] = '';
    } else if (k === 0) {
      parts[r + 1] = commas;
    } else {
      for (let i = 0; i < k; i++) {
        const p = cellCol[start + i];
        let j = i;
        while (j > 0 && rk[j - 1] > p) {
          rk[j] = rk[j - 1];
          ix[j] = ix[j - 1];
          j--;
        }
        rk[j] = p;
        ix[j] = start + i;
      }
      let s = '';
      let at = 0;
      for (let i = 0; i < k; i++) {
        const p = rk[i];
        if (p > at) s += commas.slice(0, p - at);
        s += cellText[ix[i]];
        at = p;
      }
      parts[r + 1] = s + commas.slice(0, C - 1 - at);
    }
    start = end;
  }
  return parts.join('\n') + '\n';
}

for (const name of fs.readdirSync(inDir)) {
  if (!name.endsWith('.in')) continue;
  const rows = JSON.parse(fs.readFileSync(inDir + '/' + name, 'utf8'));
  fs.writeFileSync(outDir + '/' + name.slice(0, -3) + '.out', flatten(rows));
}
