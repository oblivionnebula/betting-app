// Browser tests open a copy of the app built from a frozen data file (fixtures/app-data.json, the Fri Nov 27
// data with DEN @ PIT), not app/samples/app-data.json, so refreshing the real data never breaks them.
// The copy sits next to app/index.html (so videos/ still resolves) and is removed when the test file ends.
'use strict';
const fs = require('fs');
const path = require('path');
const { pathToFileURL } = require('url');
const { buildHtml } = require('../build.js');

const DATA_FILE = path.join(__dirname, 'fixtures', 'app-data.json');
const FILE = path.join(__dirname, '..', '.test-index-' + process.pid + '.html'); // one per test process (files run in parallel)

fs.writeFileSync(FILE, buildHtml({ dataFile: DATA_FILE }));
process.on('exit', () => { try { fs.unlinkSync(FILE); } catch (e) { /* already gone */ } });

module.exports = { DATA_FILE, FILE_URL: pathToFileURL(FILE).href };
