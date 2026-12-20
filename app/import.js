(function (root, factory) {
  'use strict';
  var limits = typeof module !== 'undefined' && module.exports ? require('./limits.js') : root.SunpathLimits;
  var analysis = typeof module !== 'undefined' && module.exports ? require('./analysis.js') : root.SunpathAnalysis;
  var api = factory(limits, analysis);
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  } else {
    root.SunpathImport = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (Limits, Analysis) {
  'use strict';

  function parseImportJson(jsonInput) {
    var raw;
    if (typeof jsonInput === 'string') {
      try {
        raw = JSON.parse(jsonInput);
      } catch (err) {
        return { ok: false, error: 'Invalid JSON syntax' };
      }
    } else if (jsonInput && typeof jsonInput === 'object') {
      raw = jsonInput;
    } else {
      return { ok: false, error: 'Empty or unsupported import input' };
    }

    if (!raw || typeof raw !== 'object') {
      return { ok: false, error: 'Root JSON value must be an object' };
    }

    if (!raw.location || typeof raw.location !== 'object') {
      return { ok: false, error: 'Missing location field' };
    }

    var lat = Number(raw.location.lat);
    var lon = Number(raw.location.lon);
    if (!Number.isFinite(lat) || !Number.isFinite(lon)) {
      return { ok: false, error: 'Invalid latitude or longitude' };
    }

    var clampedLat = Analysis.clamp(lat, Limits ? Limits.MIN_LAT : -89.999, Limits ? Limits.MAX_LAT : 89.999);
    var clampedLon = Analysis.clamp(lon, Limits ? Limits.MIN_LON : -180, Limits ? Limits.MAX_LON : 180);

    if (!Array.isArray(raw.skyline) || raw.skyline.length === 0) {
      return { ok: false, error: 'Missing or empty skyline array' };
    }

    var skyline = Analysis.normalizeSkyline(raw.skyline, Limits ? Limits.SKYLINE_BIN_COUNT : 72);
    var targetDate = typeof raw.targetDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(raw.targetDate)
      ? raw.targetDate
      : new Date().toISOString().slice(0, 10);

    var tzOffsetMinutes = Number.isFinite(Number(raw.location.tzOffsetMinutes))
      ? Number(raw.location.tzOffsetMinutes)
      : Math.round(clampedLon / 15) * 60;

    return {
      ok: true,
      data: {
        schemaVersion: Number(raw.schemaVersion) || 1,
        location: {
          cityId: typeof raw.location.cityId === 'string' ? raw.location.cityId : 'custom',
          name: typeof raw.location.name === 'string' ? raw.location.name : '',
          lat: clampedLat,
          lon: clampedLon,
          tzOffsetMinutes: tzOffsetMinutes
        },
        targetDate: targetDate,
        headingOffsetDeg: Analysis.clamp(Number(raw.headingOffsetDeg) || 0, -180, 180),
        fovVDeg: Analysis.clamp(
          Number.isFinite(Number(raw.fovVDeg)) ? Number(raw.fovVDeg) : (Limits ? Limits.DEFAULT_FOV_V_DEG : 60),
          Limits ? Limits.MIN_FOV_V_DEG : 35,
          Limits ? Limits.MAX_FOV_V_DEG : 90
        ),
        polarOrientation: raw.polarOrientation === 'north' ? 'north' : 'south',
        skyline: skyline
      }
    };
  }

  return {
    parseImportJson: parseImportJson
  };
});
