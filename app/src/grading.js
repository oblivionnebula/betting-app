// Grading past games against an exact line: hit / miss / push.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else { root.BL = root.BL || {}; root.BL.grading = factory(); }
})(this, function () {
  'use strict';

  function isWholeNumber(line) {
    return Number.isInteger(line);
  }

  // value: the stat in that game (0 is a real value; null = missing data).
  // A push (tie) can only happen when the line is a whole number.
  function gradeVsLine(value, line, side) {
    if (value === null || value === undefined) return 'no-data';
    if (value === line) return isWholeNumber(line) ? 'push' : (side === 'over' ? 'hit' : 'miss');
    var over = value > line;
    if (side === 'over') return over ? 'hit' : 'miss';
    if (side === 'under') return over ? 'miss' : 'hit';
    throw new Error('side must be "over" or "under"');
  }

  // rows: evidence rows (newest first is fine). Rows marked comparable_role:false
  // are listed but not counted, because the player's role was different.
  function historicalRecord(rows, line, side) {
    var out = { games: 0, hits: 0, misses: 0, pushes: 0, noData: 0, notComparable: 0, rows: [], hitRate: null };
    rows.forEach(function (r) {
      var result = gradeVsLine(r.value, line, side);
      var counted = result !== 'no-data' && r.comparable_role !== false;
      out.rows.push({ row: r, result: result, counted: counted });
      if (result === 'no-data') { out.noData++; return; }
      if (r.comparable_role === false) { out.notComparable++; return; }
      out.games++;
      if (result === 'hit') out.hits++;
      else if (result === 'miss') out.misses++;
      else out.pushes++;
    });
    // Hit rate leaves pushes out (a push is a refund, neither a win nor a loss).
    // This is what HAPPENED, never a win probability.
    var decided = out.hits + out.misses;
    out.hitRate = decided > 0 ? out.hits / decided : null;
    return out;
  }

  // Plain-English "what needs to happen" for a line.
  // Assumes whole-number stats (yards, catches), which is how NFL stats are kept.
  function describeOutcomes(line, side, unit) {
    var u = unit || '';
    var res = { hit: '', miss: '', push: null };
    if (isWholeNumber(line)) {
      var up = (line + 1) + ' or more ' + u, down = (line - 1) + ' or fewer ' + u;
      res.hit = side === 'over' ? up : down;
      res.miss = side === 'over' ? down : up;
      res.push = 'exactly ' + line + ' ' + u + ' is a push (a tie): the bet is refunded';
    } else if (Number.isInteger(line * 2)) {
      var hi = Math.ceil(line) + ' or more ' + u, lo = Math.floor(line) + ' or fewer ' + u;
      res.hit = side === 'over' ? hi : lo;
      res.miss = side === 'over' ? lo : hi;
    } else {
      res.hit = (side === 'over' ? 'more than ' : 'less than ') + line + ' ' + u;
      res.miss = (side === 'over' ? 'less than ' : 'more than ') + line + ' ' + u;
    }
    res.hit = res.hit.trim(); res.miss = res.miss.trim();
    if (res.push) res.push = res.push.replace('  ', ' ');
    return res;
  }

  return {
    isWholeNumber: isWholeNumber,
    gradeVsLine: gradeVsLine,
    historicalRecord: historicalRecord,
    describeOutcomes: describeOutcomes
  };
});
