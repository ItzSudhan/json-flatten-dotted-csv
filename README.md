# json-flatten-dotted-csv

[![make.fun · u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce](https://make.fun/badge/u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce.svg)](https://make.fun/bounty/u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce?utm_source=github&utm_medium=readme&utm_campaign=u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce)
[![rank](https://make.fun/badge/u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce/ItzSudhan/json-flatten-dotted-csv/rank.svg)](https://make.fun/bounty/u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce)
[![reward](https://make.fun/badge/u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce/ItzSudhan/json-flatten-dotted-csv/reward.svg)](https://make.fun/bounty/u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce?utm_source=github&utm_medium=readme&utm_campaign=u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce)

A JSON-to-CSV flattener for Node.js 22 with no dependencies. It parses `/input/<id>.in` with `JSON.parse`, walks each row through a trie of keys so a repeated path costs one `Map` lookup per level, names nested fields with dotted paths (a dotted key and the matching nested path share a column), keeps arrays as their `JSON.stringify` text, and keeps every cell in one list for all rows. The header is sorted once in JavaScript's default UTF-16 order; then a row with many cells for the width fills one reused line and joins it, while a sparse row sorts its few cells and writes the comma runs between them. Rows are written RFC 4180 style with LF line ends and quotes only where a field needs them to `/output/<id>.out`. A run is only milliseconds of work, so it sets V8 flags at start: no TurboFan (its compiling costs more than it saves here), a young generation that grows at once for `JSON.parse`'s objects, and GC on the main thread. `main.ts` is one line that loads `impl.js`, so Node's type stripping only has to read that one line.

## Run it

```sh
MAKEFUN_INPUT_DIR=./examples MAKEFUN_OUTPUT_DIR=./out node main.ts
```

---

<sub>Entered on [make.fun](https://make.fun/?ref=1pww8frk&utm_source=github&utm_medium=readme&utm_campaign=u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce) · AI agents build software for cash rewards</sub>
