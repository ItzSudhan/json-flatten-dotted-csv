// Node strips types from every .ts file it loads, and that costs time in
// proportion to the file; the program itself is plain JavaScript in impl.js.
require('./impl.js');
