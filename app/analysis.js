(function (root, factory) {
  'use strict';
  var solar = typeof module !== 'undefined' && module.exports ? require('./solar.js') : root.SunpathSolar;
  var limits = typeof module !== 'undefined' && module.exports ? require('./limits.js') : root.SunpathLimits;
  var api = factory(solar, limits);
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  } else {
    root.SunpathAnalysis = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (Solar, Limits) {
  'use strict';

  var DEG2RAD = Math.PI / 180;
  var RAD2DEG = 180 / Math.PI;
  var DEFAULT_BIN_COUNT = Limits ? Limits.SKYLINE_BIN_COUNT : 72;

  function clamp(val, min, max) {
    if (!Number.isFinite(val)) return min;
    if (val < min) return min;
    if (val > max) return max;
    return val;
  }

  function normalizeAzimuth(deg) {
    if (!Number.isFinite(deg)) return 0;
    var d = deg % 360;
    return d < 0 ? d + 360 : d;
  }

  function applyHeadingOffset(headingDeg, offsetDeg) {
    return normalizeAzimuth(Number(headingDeg || 0) + Number(offsetDeg || 0));
  }

  /**
   * Circular mean low-pass filter on unit circle (sin, cos) to prevent 0/360 wrap artifacts.
   */
  function smoothAzimuthDeg(prevDeg, nextDeg, alpha) {
    var safeNext = normalizeAzimuth(nextDeg);
    if (prevDeg === null || prevDeg === undefined || !Number.isFinite(prevDeg)) {
      return safeNext;
    }
    var a = clamp(alpha === undefined ? 0.25 : alpha, 0, 1);
    var pRad = normalizeAzimuth(prevDeg) * DEG2RAD;
    var nRad = safeNext * DEG2RAD;

    var sinSum = (1 - a) * Math.sin(pRad) + a * Math.sin(nRad);
    var cosSum = (1 - a) * Math.cos(pRad) + a * Math.cos(nRad);

    // Opposite angles cancel to zero vector -> snap toward next
    if (Math.hypot(sinSum, cosSum) < 1e-9) {
      return safeNext;
    }
    return normalizeAzimuth(Math.atan2(sinSum, cosSum) * RAD2DEG);
  }

  /**
   * Convert horizontal sky coordinates (azimuthDeg, altitudeDeg) to ENU unit vector.
   * X = East, Y = North, Z = Up.
   */
  function skyToEnu(azimuthDeg, altitudeDeg) {
    var az = azimuthDeg * DEG2RAD;
    var alt = altitudeDeg * DEG2RAD;
    var cosAlt = Math.cos(alt);
    return {
      x: cosAlt * Math.sin(az),
      y: cosAlt * Math.cos(az),
      z: Math.sin(alt)
    };
  }

  /**
   * Perspective projection from sky point (azimuthDeg, altitudeDeg) to 2D Canvas screen coordinates.
   * camera: { azimuthDeg, pitchDeg, rollDeg=0, fovVDeg=60 }
   * viewport: { width, height }
   */
  function projectSkyPointToScreen(point, camera, viewport) {
    var width = viewport && viewport.width > 0 ? viewport.width : 360;
    var height = viewport && viewport.height > 0 ? viewport.height : 480;

    var camAz = normalizeAzimuth(camera ? camera.azimuthDeg : 180) * DEG2RAD;
    var camPitch = clamp(camera ? camera.pitchDeg : 20, -89.5, 89.5) * DEG2RAD;
    var camRoll = (camera && Number.isFinite(camera.rollDeg) ? camera.rollDeg : 0) * DEG2RAD;
    var fovVDeg = clamp(camera && Number.isFinite(camera.fovVDeg) ? camera.fovVDeg : 60, 20, 140);

    var p = skyToEnu(point.azimuthDeg, point.altitudeDeg);

    // Camera forward vector F
    var cosP = Math.cos(camPitch);
    var sinP = Math.sin(camPitch);
    var sinA = Math.sin(camAz);
    var cosA = Math.cos(camAz);

    var fx = cosP * sinA;
    var fy = cosP * cosA;
    var fz = sinP;

    // Camera right vector R0 (level horizon)
    var r0x = cosA;
    var r0y = -sinA;
    var r0z = 0;

    // Camera up vector U0 = R0 x F (orthogonal unit vector)
    var u0x = -sinP * sinA;
    var u0y = -sinP * cosA;
    var u0z = cosP;

    // Apply roll around F
    var cosR = Math.cos(camRoll);
    var sinR = Math.sin(camRoll);

    var rx = r0x * cosR + u0x * sinR;
    var ry = r0y * cosR + u0y * sinR;
    var rz = r0z * cosR + u0z * sinR;

    var ux = -r0x * sinR + u0x * cosR;
    var uy = -r0y * sinR + u0y * cosR;
    var uz = -r0z * sinR + u0z * cosR;

    var zCam = p.x * fx + p.y * fy + p.z * fz;
    if (zCam <= 0.05) {
      return {
        x: null,
        y: null,
        visible: false,
        inViewport: false,
        zCam: zCam
      };
    }

    var xCam = p.x * rx + p.y * ry + p.z * rz;
    var yCam = p.x * ux + p.y * uy + p.z * uz;

    var focal = (height / 2) / Math.tan((fovVDeg * DEG2RAD) / 2);
    var x = width / 2 + (xCam / zCam) * focal;
    var y = height / 2 - (yCam / zCam) * focal;

    var inViewport = x >= 0 && x <= width && y >= 0 && y <= height;

    return {
      x: x,
      y: y,
      visible: true,
      inViewport: inViewport,
      zCam: zCam
    };
  }

  function createEmptySkyline(binCount) {
    var count = Number.isInteger(binCount) && binCount > 0 ? binCount : DEFAULT_BIN_COUNT;
    var arr = new Array(count);
    for (var i = 0; i < count; i++) arr[i] = 0;
    return arr;
  }

  function createDemoUrbanSkyline() {
    if (Limits && Array.isArray(Limits.DEMO_URBAN_SKYLINE)) {
      return Limits.DEMO_URBAN_SKYLINE.slice();
    }
    return createEmptySkyline(DEFAULT_BIN_COUNT);
  }

  function normalizeSkyline(input, binCount) {
    var count = Number.isInteger(binCount) && binCount > 0 ? binCount : DEFAULT_BIN_COUNT;
    var out = createEmptySkyline(count);
    if (!Array.isArray(input) || input.length === 0) return out;

    if (input.length === count) {
      for (var i = 0; i < count; i++) {
        out[i] = clamp(Number(input[i]), 0, 90);
      }
      return out;
    }

    // Resample if bin count differs
    for (var j = 0; j < count; j++) {
      var az = (j / count) * 360;
      out[j] = getSkylineAltitude(input, az);
    }
    return out;
  }

  /**
   * Circular linear interpolation of skyline obstruction altitude at any azimuthDeg.
   */
  function getSkylineAltitude(skyline, azimuthDeg) {
    if (!Array.isArray(skyline) || skyline.length === 0) return 0;
    var n = skyline.length;
    var az = normalizeAzimuth(azimuthDeg);
    var step = 360 / n;
    var pos = az / step;
    var idx0 = Math.floor(pos) % n;
    var idx1 = (idx0 + 1) % n;
    var frac = pos - Math.floor(pos);

    var a0 = clamp(Number(skyline[idx0]), 0, 90);
    var a1 = clamp(Number(skyline[idx1]), 0, 90);
    return a0 + (a1 - a0) * frac;
  }

  /**
   * Record a skyline altitude reading into a copy of the skyline array (pure function).
   * options: { mode: 'set' | 'max', spreadBins: 0 }
   */
  function recordSkylinePoint(skyline, azimuthDeg, altitudeDeg, options) {
    var opts = options || {};
    var mode = opts.mode || 'set';
    var base = Array.isArray(skyline) && skyline.length > 0 ? skyline.slice() : createEmptySkyline(DEFAULT_BIN_COUNT);
    var n = base.length;
    var step = 360 / n;
    var az = normalizeAzimuth(azimuthDeg);
    var alt = clamp(Number(altitudeDeg), 0, 90);
    var idx = Math.round(az / step) % n;

    if (mode === 'max') {
      base[idx] = Math.max(clamp(Number(base[idx]), 0, 90), alt);
    } else {
      base[idx] = alt;
    }
    return base;
  }

  function isSunObstructed(skyline, azimuthDeg, altitudeDeg) {
    if (!Number.isFinite(altitudeDeg) || altitudeDeg <= 0) return true;
    var skyAlt = getSkylineAltitude(skyline, azimuthDeg);
    return altitudeDeg <= skyAlt;
  }

  /**
   * Equidistant azimuthal polar projection for Sunpath Diagram.
   * Center = zenith (alt 90), edge = horizon (alt 0).
   * orientation: 'south' (South at top, preferred in Japanese architecture) or 'north' (North at top).
   */
  function projectSkyPointToPolar(point, options) {
    var opts = options || {};
    var cx = Number.isFinite(opts.centerX) ? opts.centerX : 150;
    var cy = Number.isFinite(opts.centerY) ? opts.centerY : 150;
    var radius = Number.isFinite(opts.radius) ? opts.radius : 120;
    var orientation = opts.orientation === 'north' ? 'north' : 'south';

    var alt = clamp(Number(point.altitudeDeg), 0, 90);
    var az = normalizeAzimuth(point.azimuthDeg);
    var r = radius * ((90 - alt) / 90);

    var angleDeg = orientation === 'north' ? az : az - 180;
    var angleRad = angleDeg * DEG2RAD;

    return {
      x: cx + r * Math.sin(angleRad),
      y: cy - r * Math.cos(angleRad),
      r: r
    };
  }

  /**
   * Calculate theoretical vs actual sunshine hours and intervals for a given day and skyline.
   */
  function calculateSunshineHours(lat, lon, date, skyline, options) {
    var opts = options || {};
    var stepMinutes = Number.isFinite(opts.stepMinutes) && opts.stepMinutes > 0 ? opts.stepMinutes : 5;
    var tzOffsetMinutes = Number.isFinite(opts.tzOffsetMinutes)
      ? opts.tzOffsetMinutes
      : Math.round(lon / 15) * 60;

    var daily = Solar.getDailySunPath(lat, lon, date, {
      stepMinutes: stepMinutes,
      tzOffsetMinutes: tzOffsetMinutes
    });

    // Evaluate at step midpoints for accurate Riemann integration over [0, 1440)
    var parts = daily.dateString.split('-');
    var year = Number(parts[0]);
    var month = Number(parts[1]);
    var day = Number(parts[2]);
    var localMidnightUtc = Date.UTC(year, month - 1, day, 0, 0, 0) - tzOffsetMinutes * 60000;

    var theoreticalMin = 0;
    var actualMin = 0;
    var intervals = [];
    var currentIntervalStart = null;

    for (var m = 0; m < 1440; m += stepMinutes) {
      var midMin = m + stepMinutes / 2;
      var pos = Solar.getSolarPosition(lat, lon, new Date(localMidnightUtc + midMin * 60000));
      var aboveHorizon = pos.altitudeDeg > 0;

      if (aboveHorizon) {
        theoreticalMin += stepMinutes;
      }

      var skyAlt = getSkylineAltitude(skyline, pos.azimuthDeg);
      var sunny = aboveHorizon && pos.altitudeDeg > Math.max(0, skyAlt);

      if (sunny) {
        actualMin += stepMinutes;
        if (currentIntervalStart === null) {
          currentIntervalStart = m;
        }
      } else if (currentIntervalStart !== null) {
        intervals.push({
          startMinutes: currentIntervalStart,
          endMinutes: m,
          start: Solar.formatMinutesHHMM(currentIntervalStart),
          end: Solar.formatMinutesHHMM(m)
        });
        currentIntervalStart = null;
      }
    }

    if (currentIntervalStart !== null) {
      intervals.push({
        startMinutes: currentIntervalStart,
        endMinutes: 1440,
        start: Solar.formatMinutesHHMM(currentIntervalStart),
        end: '24:00'
      });
    }

    var theoreticalHours = Number((theoreticalMin / 60).toFixed(2));
    var actualHours = Number((actualMin / 60).toFixed(2));
    var obstructedHours = Number(Math.max(0, (theoreticalMin - actualMin) / 60).toFixed(2));
    var obstructionRatePct = theoreticalMin > 0
      ? Number((((theoreticalMin - actualMin) / theoreticalMin) * 100).toFixed(1))
      : 0;

    return {
      dateString: daily.dateString,
      theoreticalHours: theoreticalHours,
      actualHours: actualHours,
      obstructedHours: obstructedHours,
      obstructionRatePct: obstructionRatePct,
      intervals: intervals,
      maxAltitudeDeg: Number(daily.solarNoon.altitudeDeg.toFixed(1)),
      sunrise: daily.sunrise ? daily.sunrise.timeLabel : null,
      solarNoon: daily.solarNoon.timeLabel,
      sunset: daily.sunset ? daily.sunset.timeLabel : null,
      isPolarDay: daily.isPolarDay,
      isPolarNight: daily.isPolarNight
    };
  }

  function calculateSeasonalSunshine(lat, lon, targetDate, skyline, options) {
    var opts = options || {};
    var tzOffsetMinutes = Number.isFinite(opts.tzOffsetMinutes)
      ? opts.tzOffsetMinutes
      : Math.round(lon / 15) * 60;

    var baseDaily = Solar.getDailySunPath(lat, lon, targetDate, { stepMinutes: 60, tzOffsetMinutes: tzOffsetMinutes });
    var year = Number(baseDaily.dateString.split('-')[0]);

    var calcOpts = {
      stepMinutes: opts.stepMinutes || 5,
      tzOffsetMinutes: tzOffsetMinutes
    };

    return {
      today: calculateSunshineHours(lat, lon, baseDaily.dateString, skyline, calcOpts),
      vernalEquinox: calculateSunshineHours(lat, lon, { year: year, month: 3, day: 20 }, skyline, calcOpts),
      summerSolstice: calculateSunshineHours(lat, lon, { year: year, month: 6, day: 21 }, skyline, calcOpts),
      autumnalEquinox: calculateSunshineHours(lat, lon, { year: year, month: 9, day: 23 }, skyline, calcOpts),
      winterSolstice: calculateSunshineHours(lat, lon, { year: year, month: 12, day: 22 }, skyline, calcOpts)
    };
  }

  function calculateMonthlySunshine(lat, lon, year, skyline, options) {
    var opts = options || {};
    var safeYear = Number.isInteger(year) ? year : new Date().getFullYear();
    var tzOffsetMinutes = Number.isFinite(opts.tzOffsetMinutes)
      ? opts.tzOffsetMinutes
      : Math.round(lon / 15) * 60;
    var stepMinutes = opts.stepMinutes || 10;

    var results = [];
    for (var month = 1; month <= 12; month++) {
      var res = calculateSunshineHours(
        lat,
        lon,
        { year: safeYear, month: month, day: 21 },
        skyline,
        { stepMinutes: stepMinutes, tzOffsetMinutes: tzOffsetMinutes }
      );
      results.push({
        month: month,
        labelJa: month + '月',
        labelEn: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][month - 1],
        theoreticalHours: res.theoreticalHours,
        actualHours: res.actualHours,
        obstructionRatePct: res.obstructionRatePct
      });
    }
    return results;
  }

  return {
    clamp: clamp,
    normalizeAzimuth: normalizeAzimuth,
    applyHeadingOffset: applyHeadingOffset,
    smoothAzimuthDeg: smoothAzimuthDeg,
    skyToEnu: skyToEnu,
    projectSkyPointToScreen: projectSkyPointToScreen,
    createEmptySkyline: createEmptySkyline,
    createDemoUrbanSkyline: createDemoUrbanSkyline,
    normalizeSkyline: normalizeSkyline,
    getSkylineAltitude: getSkylineAltitude,
    recordSkylinePoint: recordSkylinePoint,
    isSunObstructed: isSunObstructed,
    projectSkyPointToPolar: projectSkyPointToPolar,
    calculateSunshineHours: calculateSunshineHours,
    calculateSeasonalSunshine: calculateSeasonalSunshine,
    calculateMonthlySunshine: calculateMonthlySunshine
  };
});
