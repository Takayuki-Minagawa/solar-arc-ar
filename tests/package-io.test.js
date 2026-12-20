'use strict';

const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const Analysis = require('../app/analysis.js');
const Exporter = require('../app/export.js');
const Importer = require('../app/import.js');

describe('app/export.js & app/import.js - Export/Import round-trip & CSV/ZIP generation', () => {
  it('round-trips export JSON through parseImportJson cleanly', () => {
    const demoSky = Analysis.createDemoUrbanSkyline();
    const payload = Exporter.buildExportPayload({
      location: { cityId: 'osaka', name: '大阪', lat: 34.6937, lon: 135.5023, tzOffsetMinutes: 540 },
      targetDate: '2026-06-21',
      headingOffsetDeg: -12,
      fovVDeg: 64,
      polarOrientation: 'north',
      skyline: demoSky
    });

    const json = Exporter.serializeExportJson(payload);
    const parsed = Importer.parseImportJson(json);

    assert.equal(parsed.ok, true);
    assert.equal(parsed.data.location.cityId, 'osaka');
    assert.equal(parsed.data.location.lat, 34.6937);
    assert.equal(parsed.data.location.lon, 135.5023);
    assert.equal(parsed.data.targetDate, '2026-06-21');
    assert.equal(parsed.data.headingOffsetDeg, -12);
    assert.equal(parsed.data.fovVDeg, 64);
    assert.equal(parsed.data.polarOrientation, 'north');
    assert.equal(parsed.data.skyline.length, 72);
    assert.deepEqual(parsed.data.skyline, demoSky);
  });

  it('builds UTF-8 BOM CSV with seasonal, monthly, and 72 skyline rows', () => {
    const payload = Exporter.buildExportPayload({
      location: { cityId: 'tokyo', name: '東京', lat: 35.6812, lon: 139.7671, tzOffsetMinutes: 540 },
      targetDate: '2026-12-22',
      skyline: Analysis.createDemoUrbanSkyline()
    });
    const csv = Exporter.buildSunshineCsv(payload);
    assert.ok(csv.startsWith('\uFEFF'), 'CSV should include UTF-8 BOM');
    assert.ok(csv.includes('[Seasonal Sunshine Summary]'));
    assert.ok(csv.includes('[Monthly Sunshine Summary]'));
    assert.ok(csv.includes('[Skyline Profile]'));
    assert.ok(csv.includes('Winter Solstice'));
    assert.ok(csv.includes('355,'));
  });

  it('rejects malformed or incomplete JSON safely', () => {
    assert.equal(Importer.parseImportJson('{bad json').ok, false);
    assert.equal(Importer.parseImportJson('{}').ok, false);
    assert.equal(Importer.parseImportJson(JSON.stringify({ location: { lat: 35, lon: 139 } })).ok, false);
  });

  it('creates ZIP archive via JSZip constructor', async () => {
    const added = [];
    class MockJSZip {
      file(name, content) { added.push({ name, content }); }
      async generateAsync() { return { size: added.length, type: 'application/zip' }; }
    }
    const zip = await Exporter.buildZipBlob([
      { name: 'a.json', content: '{}' },
      { name: 'b.csv', content: 'x,y' }
    ], MockJSZip);
    assert.equal(added.length, 2);
    assert.equal(zip.type, 'application/zip');
  });
});
