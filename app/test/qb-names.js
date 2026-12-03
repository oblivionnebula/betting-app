// Real QB full names from nflverse games.csv (frozen copy, fixtures/reasons-2026-11-29), for the banned-word
// rule's exemption (W2l, plain.bannedIn): "Drew Lock" is a player, not a promise. Exact names only.
'use strict';
const fs = require('fs');
const path = require('path');

const CSV = path.join(__dirname, 'fixtures', 'reasons-2026-11-29', 'games.csv');
const [head, ...rows] = fs.readFileSync(CSV, 'utf8').trim().split('\n').map((l) => l.split(','));
const cols = ['home_qb_name', 'away_qb_name'].map((c) => head.indexOf(c));
const QB_NAMES = [...new Set(rows.flatMap((r) => cols.map((i) => r[i]).filter(Boolean)))];

module.exports = { QB_NAMES };
