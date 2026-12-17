// Flatten a JSON array of objects into one CSV table.
// Reads /input/<id>.in, writes /output/<id>.out (or the MAKEFUN_* dirs).
const fs = require('fs');

const inDir = process.env.MAKEFUN_INPUT_DIR || '/input';
const outDir = process.env.MAKEFUN_OUTPUT_DIR || '/output';

const NEEDS_QUOTES = /[",\n\r]/;
const QUOTE = /"/g;

function csvField(s) {
  return NEEDS_QUOTES.test(s) ? '"' + s.replace(QUOTE, '""') + '"' : s;
}

function flatten(rows) {
  // Column ids by dotted name; a dotted key and a nested path that spell the
  // same name share one id. A trie of keys caches each path's id so repeated
  // paths need no string building.
  const idByName = new Map();
  const names = [];
  const root = { name: '', col: -1, kids: new Map() };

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

  const rowCols = [];
  const rowVals = [];
  let cols, vals;

  function walk(obj, node) {
    for (const key in obj) {
      const v = obj[key];
      let child = node.kids.get(key);
      if (child === undefined) {
        child = { name: node === root ? key : node.name + '.' + key, col: -1, kids: new Map() };
        node.kids.set(key, child);
      }
      if (v !== null && typeof v === 'object' && !Array.isArray(v)) {
        walk(v, child);
        continue;
      }
      const id = child.col >= 0 ? child.col : columnOf(child);
      let cell;
      if (typeof v === 'string') cell = csvField(v);
      else if (v === null) cell = '';
      else if (typeof v === 'object') cell = csvField(JSON.stringify(v));
      else cell = String(v);
      cols.push(id);
      vals.push(cell);
    }
  }

  for (let r = 0; r < rows.length; r++) {
    cols = [];
    vals = [];
    walk(rows[r], root);
    rowCols.push(cols);
    rowVals.push(vals);
  }

  // Header order: JavaScript's default sort (UTF-16 code units).
  const order = names.map((_, i) => i).sort((a, b) => (names[a] < names[b] ? -1 : names[a] > names[b] ? 1 : 0));
  const C = names.length;
  const rank = new Int32Array(C);
  const header = new Array(C);
  for (let p = 0; p < C; p++) {
    rank[order[p]] = p;
    header[p] = csvField(names[order[p]]);
  }

  const parts = [header.join(',') + '\n'];
  const commas = C > 0 ? ','.repeat(C - 1) : '';
  for (let r = 0; r < rows.length; r++) {
    const cs = rowCols[r];
    const vs = rowVals[r];
    const k = cs.length;
    if (k === 0) {
      parts.push(commas + '\n');
      continue;
    }
    const idx = new Array(k);
    for (let i = 0; i < k; i++) idx[i] = i;
    if (k > 1) idx.sort((a, b) => rank[cs[a]] - rank[cs[b]]);
    let line = '';
    let at = 0;
    for (let i = 0; i < k; i++) {
      const p = rank[cs[idx[i]]];
      if (p > at) line += commas.slice(0, p - at);
      line += vs[idx[i]];
      at = p;
    }
    parts.push(line + commas.slice(0, C - 1 - at) + '\n');
  }
  return parts.join('');
}

for (const name of fs.readdirSync(inDir)) {
  if (!name.endsWith('.in')) continue;
  const rows = JSON.parse(fs.readFileSync(inDir + '/' + name, 'utf8'));
  fs.writeFileSync(outDir + '/' + name.slice(0, -3) + '.out', flatten(rows));
}
