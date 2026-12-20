'use strict';

const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const App = require('../app/app.js');

const ROOT = path.resolve(__dirname, '..');

function readText(relPath) {
  return fs.readFileSync(path.join(ROOT, relPath), 'utf8');
}

describe('HTML structure, SRI hashes, a11y, i18n parity, and legal links', () => {
  const indexHtml = readText('index.html');
  const appHtml = readText('app/index.html');
  const termsHtml = readText('legal/terms.html');
  const privacyHtml = readText('legal/privacy.html');

  it('includes exact verified SRI hashes and security attributes for Chart.js v4.5.1 and JSZip v3.10.1', () => {
    assert.ok(appHtml.includes('https://cdn.jsdelivr.net/npm/chart.js@4.5.1/dist/chart.umd.min.js'));
    assert.ok(appHtml.includes('integrity="sha384-jb8JQMbMoBUzgWatfe6COACi2ljcDdZQ2OxczGA3bGNeWe+6DChMTBJemed7ZnvJ"'));
    assert.ok(appHtml.includes('https://cdn.jsdelivr.net/npm/jszip@3.10.1/dist/jszip.min.js'));
    assert.ok(appHtml.includes('integrity="sha384-+mbV2IY1Zk/X1p/nWllGySJSUN8uMs+gUAN10Or95UBH0fpj6GfKgPmgC5EXieXG"'));
    assert.ok(appHtml.includes('crossorigin="anonymous"'));
    assert.ok(appHtml.includes('referrerpolicy="no-referrer"'));
  });

  it('contains all required UI IDs and accessibility attributes across index.html and app/index.html', () => {
    const requiredIndexIds = ['agreeCheck', 'startDiagBtn', 'proceedArBtn', 'proceedSimBtn', 'langToggle', 'themeToggle', 'diagStatus'];
    for (const id of requiredIndexIds) {
      assert.ok(indexHtml.includes(`id="${id}"`), `Missing #${id} in index.html`);
    }
    assert.ok(indexHtml.includes('role="status"') && indexHtml.includes('aria-live="polite"'));
    assert.ok(indexHtml.includes('./legal/terms.html'));
    assert.ok(indexHtml.includes('./legal/privacy.html'));

    const requiredAppIds = [
      'mainContent', 'arCanvas', 'sunpathCanvas', 'sunshineChart',
      'tabAr', 'tabAnalysis', 'panelAr', 'panelAnalysis',
      'helpBtn', 'helpModal', 'langToggle', 'themeToggle',
      'loadDemoBtn', 'recordPointBtn', 'headingOffsetSlider', 'fovSlider',
      'exportArPngBtn', 'exportSunpathPngBtn', 'exportCsvBtn', 'exportJsonBtn', 'exportZipBtn', 'importJsonInput'
    ];
    for (const id of requiredAppIds) {
      assert.ok(appHtml.includes(`id="${id}"`), `Missing #${id} in app/index.html`);
    }
    assert.ok(appHtml.includes('role="tablist"'));
    assert.ok(appHtml.includes('role="dialog"') && appHtml.includes('aria-modal="true"'));
    assert.ok(appHtml.includes('role="status"') && appHtml.includes('aria-live="polite"'));
    assert.ok(appHtml.includes('../legal/terms.html'));
    assert.ok(appHtml.includes('../legal/privacy.html'));
  });

  it('has matching ja/en i18n keys and bilingual help manual content', () => {
    const jaKeys = Object.keys(App.I18N.ja).sort();
    const enKeys = Object.keys(App.I18N.en).sort();
    assert.deepEqual(enKeys, jaKeys);

    const helpJa = App.getHelpContentHtml('ja');
    const helpEn = App.getHelpContentHtml('en');
    assert.ok(helpJa.includes('免責事項') && helpJa.includes('スカイライン'));
    assert.ok(helpEn.includes('Disclaimer') && helpEn.includes('Skyline'));
  });

  it('includes legal disclaimers and has no leaked local filesystem paths', () => {
    assert.ok(termsHtml.includes('磁気センサー') || termsHtml.includes('磁気コンパス'));
    assert.ok(privacyHtml.includes('jsDelivr'));

    const filesToScan = [
      'index.html', 'diagnostics.js', 'diagnostics.css',
      'app/index.html', 'app/style.css', 'app/app.js', 'app/solar.js',
      'app/analysis.js', 'app/sensor.js', 'app/export.js', 'app/import.js',
      'legal/terms.html', 'legal/privacy.html'
    ];
    for (const rel of filesToScan) {
      const content = readText(rel);
      assert.equal(content.includes('/Users/'), false, `Found local path in ${rel}`);
    }
  });
});
