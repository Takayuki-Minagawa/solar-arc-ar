(function (root, factory) {
  'use strict';
  var limits = typeof module !== 'undefined' && module.exports ? require('./limits.js') : root.SunpathLimits;
  var analysis = typeof module !== 'undefined' && module.exports ? require('./analysis.js') : root.SunpathAnalysis;
  var api = factory(limits, analysis);
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  } else {
    root.SunpathExport = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (Limits, Analysis) {
  'use strict';

  function csvEscape(val) {
    var s = val === null || val === undefined ? '' : String(val);
    if (/[",\r\n]/.test(s)) {
      return '"' + s.replace(/"/g, '""') + '"';
    }
    return s;
  }

  function formatTimestampSlug(date) {
    var d = date instanceof Date ? date : new Date();
    function pad(n) { return n < 10 ? '0' + n : String(n); }
    return (
      d.getFullYear() +
      pad(d.getMonth() + 1) +
      pad(d.getDate()) +
      '_' +
      pad(d.getHours()) +
      pad(d.getMinutes()) +
      pad(d.getSeconds())
    );
  }

  /**
   * Build canonical JSON payload for export & re-import.
   */
  function buildExportPayload(state) {
    var s = state || {};
    var skyline = Analysis.normalizeSkyline(s.skyline);
    var loc = s.location || { cityId: 'tokyo', name: '東京', lat: 35.6812, lon: 139.7671, tzOffsetMinutes: 540 };
    var targetDate = s.targetDate || new Date().toISOString().slice(0, 10);

    var seasonal = s.seasonal || Analysis.calculateSeasonalSunshine(
      loc.lat,
      loc.lon,
      targetDate,
      skyline,
      { tzOffsetMinutes: loc.tzOffsetMinutes }
    );
    var year = Number(String(targetDate).slice(0, 4)) || new Date().getFullYear();
    var monthly = s.monthly || Analysis.calculateMonthlySunshine(
      loc.lat,
      loc.lon,
      year,
      skyline,
      { tzOffsetMinutes: loc.tzOffsetMinutes }
    );

    return {
      schemaVersion: Limits ? Limits.SCHEMA_VERSION : 1,
      app: Limits ? Limits.APP_NAME : 'Sunpath-AR-Viewer',
      version: Limits ? Limits.APP_VERSION : '0.1.0',
      exportedAt: s.exportedAt || new Date().toISOString(),
      location: {
        cityId: loc.cityId || 'custom',
        name: loc.name || '',
        lat: Number(loc.lat),
        lon: Number(loc.lon),
        tzOffsetMinutes: Number.isFinite(loc.tzOffsetMinutes) ? loc.tzOffsetMinutes : 540
      },
      targetDate: targetDate,
      headingOffsetDeg: Number.isFinite(s.headingOffsetDeg) ? s.headingOffsetDeg : 0,
      fovVDeg: Number.isFinite(s.fovVDeg) ? s.fovVDeg : 60,
      polarOrientation: s.polarOrientation === 'north' ? 'north' : 'south',
      skylineStepDeg: 360 / skyline.length,
      skyline: skyline,
      seasonal: seasonal,
      monthly: monthly
    };
  }

  function serializeExportJson(payload) {
    return JSON.stringify(payload, null, 2);
  }

  /**
   * Build UTF-8 BOM CSV summarizing location, seasonal daylight, monthly daylight, and skyline bins.
   */
  function buildSunshineCsv(payload) {
    var p = payload || buildExportPayload({});
    var lines = [];

    lines.push('# Sunpath AR Viewer & Sky Daylight Report');
    lines.push(['App', p.app, 'Version', p.version].map(csvEscape).join(','));
    lines.push(['ExportedAt', p.exportedAt, 'TargetDate', p.targetDate].map(csvEscape).join(','));
    lines.push(['Location', p.location.name || p.location.cityId, 'Latitude', p.location.lat, 'Longitude', p.location.lon].map(csvEscape).join(','));
    lines.push(['HeadingOffsetDeg', p.headingOffsetDeg, 'FovVDeg', p.fovVDeg].map(csvEscape).join(','));
    lines.push('');

    // Seasonal section
    lines.push('[Seasonal Sunshine Summary]');
    lines.push(['Season', 'Date', 'TheoreticalHours', 'ActualHours', 'ObstructionPct', 'MaxAltitudeDeg', 'Sunrise', 'SolarNoon', 'Sunset', 'Intervals'].join(','));

    var seasonKeys = [
      ['today', 'Target Date'],
      ['vernalEquinox', 'Vernal Equinox'],
      ['summerSolstice', 'Summer Solstice'],
      ['autumnalEquinox', 'Autumnal Equinox'],
      ['winterSolstice', 'Winter Solstice']
    ];
    for (var i = 0; i < seasonKeys.length; i++) {
      var key = seasonKeys[i][0];
      var label = seasonKeys[i][1];
      var item = p.seasonal && p.seasonal[key];
      if (!item) continue;
      var ivStr = (item.intervals || []).map(function (iv) { return iv.start + '-' + iv.end; }).join(' / ');
      lines.push([
        label,
        item.dateString,
        item.theoreticalHours,
        item.actualHours,
        item.obstructionRatePct,
        item.maxAltitudeDeg,
        item.sunrise || '-',
        item.solarNoon || '-',
        item.sunset || '-',
        ivStr || '-'
      ].map(csvEscape).join(','));
    }
    lines.push('');

    // Monthly section
    lines.push('[Monthly Sunshine Summary]');
    lines.push(['Month', 'TheoreticalHours', 'ActualHours', 'ObstructionPct'].join(','));
    var monthly = p.monthly || [];
    for (var m = 0; m < monthly.length; m++) {
      var mo = monthly[m];
      lines.push([mo.month, mo.theoreticalHours, mo.actualHours, mo.obstructionRatePct].map(csvEscape).join(','));
    }
    lines.push('');

    // Skyline bins
    lines.push('[Skyline Profile]');
    lines.push(['AzimuthDeg', 'ObstructionAltitudeDeg'].join(','));
    var skyline = p.skyline || [];
    var step = skyline.length > 0 ? 360 / skyline.length : 5;
    for (var b = 0; b < skyline.length; b++) {
      lines.push([Number((b * step).toFixed(1)), Number(skyline[b].toFixed(1))].map(csvEscape).join(','));
    }

    return '\uFEFF' + lines.join('\r\n') + '\r\n';
  }

  function canvasToPngBlob(canvas) {
    if (!canvas) return Promise.resolve(null);
    return new Promise(function (resolve) {
      if (typeof canvas.toBlob === 'function') {
        canvas.toBlob(function (blob) { resolve(blob); }, 'image/png');
      } else {
        resolve(null);
      }
    });
  }

  function buildZipBlob(entries, JSZipLib) {
    var ZipCtor = JSZipLib || (typeof JSZip !== 'undefined' ? JSZip : null);
    if (!ZipCtor) {
      return Promise.reject(new Error('JSZip is not loaded'));
    }
    var zip = new ZipCtor();
    var list = entries || [];
    for (var i = 0; i < list.length; i++) {
      var entry = list[i];
      if (entry && entry.name && entry.content !== null && entry.content !== undefined) {
        zip.file(entry.name, entry.content);
      }
    }
    return zip.generateAsync({ type: 'blob' });
  }

  function downloadBlob(blob, filename) {
    if (typeof document === 'undefined' || typeof URL === 'undefined' || !blob) return false;
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(function () {
      URL.revokeObjectURL(url);
    }, 1000);
    return true;
  }

  function shareFiles(files, title, text) {
    if (typeof navigator === 'undefined' || typeof navigator.share !== 'function') {
      return Promise.resolve({ ok: false, reason: 'unsupported' });
    }
    var shareData = { title: title || 'Sunpath AR Report', text: text || '' };
    if (files && files.length && typeof navigator.canShare === 'function' && navigator.canShare({ files: files })) {
      shareData.files = files;
    }
    return navigator.share(shareData).then(function () {
      return { ok: true };
    }).catch(function (err) {
      return { ok: false, reason: err && err.name ? err.name : 'failed' };
    });
  }

  return {
    formatTimestampSlug: formatTimestampSlug,
    buildExportPayload: buildExportPayload,
    serializeExportJson: serializeExportJson,
    buildSunshineCsv: buildSunshineCsv,
    canvasToPngBlob: canvasToPngBlob,
    buildZipBlob: buildZipBlob,
    downloadBlob: downloadBlob,
    shareFiles: shareFiles
  };
});
