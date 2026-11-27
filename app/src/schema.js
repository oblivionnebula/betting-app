// Snapshot format (version 1) and validation. See docs/snapshot-format.md.
// Unknown extra fields are allowed everywhere, so later tasks can add things
// like weather, game lines, or last-5 vs total without breaking old snapshots.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./odds.js'));
  else { root.BL = root.BL || {}; root.BL.schema = factory(root.BL.odds); }
})(this, function (odds) {
  'use strict';

  var PROP_TYPES = {
    receiving_yards: { label: 'Receiving yards', unit: 'yards', term: 'receiving-yards' },
    receptions: { label: 'Receptions', unit: 'catches', term: 'receptions' },
    rushing_yards: { label: 'Rushing yards', unit: 'yards', term: 'rushing-yards' },
    passing_yards: { label: 'Passing yards', unit: 'yards', term: 'passing-yards' }
  };
  var SNAPSHOT_TYPES = ['current', 'opening', 'closing', 'historical'];
  var ISO_WITH_ZONE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:\d{2})$/;
  var DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;

  function isObj(v) { return v !== null && typeof v === 'object' && !Array.isArray(v); }
  function has(o, k) { return Object.prototype.hasOwnProperty.call(o, k); }
  function isText(v) { return typeof v === 'string' && v.trim() !== ''; }
  function isIso(v) { return typeof v === 'string' && ISO_WITH_ZONE.test(v) && !isNaN(Date.parse(v)); }

  function validateSnapshot(data) {
    var errors = [];
    function err(path, msg) { errors.push(path + ' ' + msg); }
    // Fields that must be present; null is allowed only where noted.
    function need(o, path, key, test, msg, nullable) {
      var p = path + '.' + key;
      if (!has(o, key)) return err(p, 'is missing' + (nullable ? ' (write null if unknown)' : ''));
      if (o[key] === null && nullable) return;
      if (!test(o[key])) err(p, msg);
    }

    if (!isObj(data)) return { ok: false, errors: ['The snapshot must be a JSON object (it should start with {).'] };

    var m = data.metadata;
    if (!isObj(m)) err('metadata', 'is missing or not an object');
    else {
      need(m, 'metadata', 'schema_version', function (v) { return typeof v === 'string' && /^1(\.\d+)*$/.test(v); }, 'must be "1.0" (this app reads version 1 snapshots)');
      need(m, 'metadata', 'status', function (v) { return v === 'demo' || v === 'imported'; }, 'must be "demo" or "imported"');
      need(m, 'metadata', 'generated_at', isIso, 'must be a date and time with a timezone, like "2026-12-06T09:00:00-05:00"');
      need(m, 'metadata', 'source', isText, 'must be text saying where the data came from');
      need(m, 'metadata', 'notes', function (v) { return typeof v === 'string'; }, 'must be text', true);
    }

    ['games', 'markets', 'evidence', 'analysis'].forEach(function (k) {
      if (!Array.isArray(data[k])) err(k, 'is missing or not a list (use [] if empty)');
    });
    if (errors.length) return { ok: false, errors: errors };

    var gameIds = {}, marketIds = {};
    data.games.forEach(function (g, i) {
      var p = 'games[' + i + ']';
      if (!isObj(g)) return err(p, 'must be an object');
      need(g, p, 'id', isText, 'must be text');
      if (isText(g.id)) { if (gameIds[g.id]) err(p + '.id', 'is used twice ("' + g.id + '")'); gameIds[g.id] = true; }
      need(g, p, 'season', Number.isInteger, 'must be a whole number like 2026', true);
      need(g, p, 'week', Number.isInteger, 'must be a whole number like 14', true);
      need(g, p, 'home', isText, 'must be the home team');
      need(g, p, 'away', isText, 'must be the away team');
      need(g, p, 'kickoff', isIso, 'must be a date and time with a timezone, like "2026-12-06T13:00:00-05:00"');
      if (has(g, 'timezone') && g.timezone !== null && !isText(g.timezone)) err(p + '.timezone', 'must be a timezone name like "America/New_York"');
    });

    data.markets.forEach(function (mk, i) {
      var p = 'markets[' + i + ']';
      if (!isObj(mk)) return err(p, 'must be an object');
      need(mk, p, 'id', isText, 'must be text');
      if (isText(mk.id)) { if (marketIds[mk.id]) err(p + '.id', 'is used twice ("' + mk.id + '")'); marketIds[mk.id] = true; }
      need(mk, p, 'game_id', function (v) { return isText(v) && gameIds[v]; }, 'must match one of the games\' ids');
      need(mk, p, 'player_id', isText, 'must be text', true);
      need(mk, p, 'player_name', isText, 'must be the player\'s name');
      need(mk, p, 'prop_type', isText, 'must be a prop type like "receiving_yards"');
      need(mk, p, 'side', function (v) { return v === 'over' || v === 'under'; }, 'must be "over" or "under"');
      need(mk, p, 'line', function (v) { return typeof v === 'number' && isFinite(v) && v >= 0; }, 'must be a number like 62.5 or 5');
      need(mk, p, 'american_odds', odds.isValidAmericanOdds, 'must be a number like -110 or +120 (or null if there is no price)', true);
      need(mk, p, 'sportsbook', isText, 'must be the sportsbook name, like "betmgm"');
      need(mk, p, 'snapshot_type', function (v) { return SNAPSHOT_TYPES.indexOf(v) >= 0; }, 'must be one of: ' + SNAPSHOT_TYPES.join(', '), true);
      need(mk, p, 'captured_at', isIso, 'must be a date and time with a timezone', true);
      need(mk, p, 'source_ref', isText, 'must be text', true);
    });

    data.evidence.forEach(function (ev, i) {
      var p = 'evidence[' + i + ']';
      if (!isObj(ev)) return err(p, 'must be an object');
      need(ev, p, 'player_id', isText, 'must be text');
      need(ev, p, 'game_date', function (v) { return typeof v === 'string' && DATE_ONLY.test(v); }, 'must be a date like "2026-11-29"');
      need(ev, p, 'opponent', isText, 'must be the opponent team');
      need(ev, p, 'stat_type', isText, 'must be a stat type like "receiving_yards"');
      need(ev, p, 'value', function (v) { return typeof v === 'number' && isFinite(v); }, 'must be a number (0 is fine) or null if missing', true);
      need(ev, p, 'unit', isText, 'must be a unit like "yards"');
      need(ev, p, 'role_note', function (v) { return typeof v === 'string'; }, 'must be text', true);
      need(ev, p, 'comparable_role', function (v) { return typeof v === 'boolean'; }, 'must be true or false', true);
      need(ev, p, 'source', isText, 'must be text', true);
    });

    var analyzed = {};
    data.analysis.forEach(function (a, i) {
      var p = 'analysis[' + i + ']';
      if (!isObj(a)) return err(p, 'must be an object');
      need(a, p, 'market_id', function (v) { return isText(v) && marketIds[v]; }, 'must match one of the markets\' ids');
      // One card per price: a second analysis for the same market would duplicate the card.
      if (isText(a.market_id)) {
        if (has(analyzed, a.market_id)) err(p + '.market_id', 'is already used by analysis[' + analyzed[a.market_id] + '] ("' + a.market_id + '"); use one analysis per market');
        else analyzed[a.market_id] = i;
      }
      need(a, p, 'rationale', isText, 'must be text (the strongest reason it could hit)');
      need(a, p, 'counterargument', isText, 'must be text (the strongest reason it could miss)');
      need(a, p, 'takeaway', isText, 'must be text (the line to say on camera)');
      if (!has(a, 'projection')) return err(p + '.projection', 'is missing (write null if there is no projection)');
      var pr = a.projection;
      if (pr === null) return;
      var pp = p + '.projection';
      if (!isObj(pr)) return err(pp, 'must be null or an object');
      need(pr, pp, 'probability', function (v) { return typeof v === 'number' && v > 0 && v < 1; }, 'must be a number between 0 and 1, like 0.58');
      need(pr, pp, 'by', isText, 'must say who or what made the projection');
      need(pr, pp, 'method', isText, 'must describe the method');
      need(pr, pp, 'inputs', function (v) { return Array.isArray(v) && v.every(isText); }, 'must be a list of text items');
      need(pr, pp, 'uncertainty', isText, 'must describe how uncertain it is');
    });

    return errors.length ? { ok: false, errors: errors } : { ok: true, errors: [], snapshot: data };
  }

  function parseSnapshotText(text) {
    if (typeof text !== 'string' || text.trim() === '') return { ok: false, errors: ['Paste a snapshot first.'] };
    var data;
    try { data = JSON.parse(text); } catch (e) {
      return { ok: false, errors: ['This isn\'t valid JSON, so nothing was loaded. (' + e.message + ')'] };
    }
    return validateSnapshot(data);
  }

  // Import: on success returns the new snapshot; on failure keeps the current one.
  function importSnapshot(current, text) {
    var r = parseSnapshotText(text);
    return r.ok ? { snapshot: r.snapshot, errors: [] } : { snapshot: current, errors: r.errors };
  }

  function propInfo(propType) {
    return PROP_TYPES[propType] || { label: propType.replace(/_/g, ' ').replace(/^./, function (c) { return c.toUpperCase(); }), unit: '', term: 'prop' };
  }

  return {
    PROP_TYPES: PROP_TYPES,
    SNAPSHOT_TYPES: SNAPSHOT_TYPES,
    validateSnapshot: validateSnapshot,
    parseSnapshotText: parseSnapshotText,
    importSnapshot: importSnapshot,
    propInfo: propInfo
  };
});
