(function (root, factory) {
  'use strict';
  var api = factory();
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  } else {
    root.SunpathSolar = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  var DEG2RAD = Math.PI / 180;
  var RAD2DEG = 180 / Math.PI;

  function clamp(val, min, max) {
    if (!Number.isFinite(val)) return min;
    if (val < min) return min;
    if (val > max) return max;
    return val;
  }

  function normalizeDeg(deg) {
    var d = deg % 360;
    return d < 0 ? d + 360 : d;
  }

  function clampLat(lat) {
    return clamp(Number(lat), -89.999, 89.999);
  }

  function clampLon(lon) {
    var v = Number(lon);
    if (!Number.isFinite(v)) return 0;
    while (v > 180) v -= 360;
    while (v < -180) v += 360;
    return v;
  }

  function formatMinutesHHMM(totalMinutes) {
    if (!Number.isFinite(totalMinutes)) return '--:--';
    var mins = Math.round(totalMinutes);
    mins = ((mins % 1440) + 1440) % 1440;
    var h = Math.floor(mins / 60);
    var m = mins % 60;
    return (h < 10 ? '0' : '') + h + ':' + (m < 10 ? '0' : '') + m;
  }

  /**
   * Convert Date to Julian Day (UTC).
   */
  function getJulianDay(date) {
    var d = date instanceof Date ? date : new Date(date);
    var ms = d.getTime();
    if (!Number.isFinite(ms)) {
      ms = Date.now();
    }
    return ms / 86400000 + 2440587.5;
  }

  /**
   * NOAA / Jean Meeus solar position algorithm.
   * Returns azimuthDeg (0=N, 90=E, 180=S, 270=W), altitudeDeg (-90..90),
   * declinationDeg, equationOfTimeMinutes, hourAngleDeg.
   */
  function getSolarPosition(lat, lon, date) {
    var safeLat = clampLat(lat);
    var safeLon = clampLon(lon);
    var d = date instanceof Date ? date : new Date(date);
    if (!Number.isFinite(d.getTime())) {
      d = new Date();
    }

    var jd = getJulianDay(d);
    var t = (jd - 2451545.0) / 36525.0; // Julian Century

    // Geometric Mean Longitude of the Sun (deg)
    var l0 = normalizeDeg(280.46646 + t * (36000.76983 + 0.0003032 * t));

    // Geometric Mean Anomaly of the Sun (deg)
    var mDeg = 357.52911 + t * (35999.05029 - 0.0001537 * t);
    var mRad = mDeg * DEG2RAD;

    // Eccentricity of Earth's orbit
    var e = 0.016708634 - t * (0.000042037 + 0.0000001267 * t);

    // Sun Equation of Center (deg)
    var cDeg =
      Math.sin(mRad) * (1.914602 - t * (0.004817 + 0.000014 * t)) +
      Math.sin(2 * mRad) * (0.019993 - 0.000101 * t) +
      Math.sin(3 * mRad) * 0.000289;

    // Sun True Longitude & Apparent Longitude (deg)
    var trueLon = l0 + cDeg;
    var omega = 125.04 - 1934.136 * t;
    var lambda = trueLon - 0.00569 - 0.00478 * Math.sin(omega * DEG2RAD);

    // Mean & Corrected Obliquity of the Ecliptic (deg)
    var eps0 = 23 + (26 + (21.448 - t * (46.815 + t * (0.00059 - t * 0.001813))) / 60) / 60;
    var eps = eps0 + 0.00256 * Math.cos(omega * DEG2RAD);

    var epsRad = eps * DEG2RAD;
    var lambdaRad = lambda * DEG2RAD;

    // Solar Declination (rad)
    var sinDecl = clamp(Math.sin(epsRad) * Math.sin(lambdaRad), -1, 1);
    var declRad = Math.asin(sinDecl);

    // Equation of Time (minutes)
    var y = Math.tan(epsRad / 2);
    y = y * y;
    var l0Rad = l0 * DEG2RAD;
    var eqTimeMin =
      4 *
      RAD2DEG *
      (y * Math.sin(2 * l0Rad) -
        2 * e * Math.sin(mRad) +
        4 * e * y * Math.sin(mRad) * Math.cos(2 * l0Rad) -
        0.5 * y * y * Math.sin(4 * l0Rad) -
        1.25 * e * e * Math.sin(2 * mRad));

    // True Solar Time (minutes, 0..1440)
    var utcMinutes =
      d.getUTCHours() * 60 +
      d.getUTCMinutes() +
      d.getUTCSeconds() / 60 +
      d.getUTCMilliseconds() / 60000;

    var trueSolarTime = ((utcMinutes + eqTimeMin + 4 * safeLon) % 1440 + 1440) % 1440;

    // Solar Hour Angle (deg): negative in morning, 0 at solar noon, positive in afternoon
    var hourAngleDeg = trueSolarTime / 4 - 180;
    var haRad = hourAngleDeg * DEG2RAD;
    var latRad = safeLat * DEG2RAD;

    // Solar Elevation / Altitude (geometric)
    var sinAlt = clamp(
      Math.sin(latRad) * Math.sin(declRad) +
        Math.cos(latRad) * Math.cos(declRad) * Math.cos(haRad),
      -1,
      1
    );
    var altRad = Math.asin(sinAlt);
    var altitudeDeg = altRad * RAD2DEG;

    // Solar Azimuth (0=N, 90=E, 180=S, 270=W) via atan2 (singularity-free)
    var sinAz = -Math.cos(declRad) * Math.sin(haRad);
    var cosAz = Math.sin(declRad) * Math.cos(latRad) - Math.cos(declRad) * Math.sin(latRad) * Math.cos(haRad);
    var azimuthDeg = normalizeDeg(Math.atan2(sinAz, cosAz) * RAD2DEG);

    return {
      azimuthDeg: azimuthDeg,
      altitudeDeg: altitudeDeg,
      declinationDeg: declRad * RAD2DEG,
      equationOfTimeMinutes: eqTimeMin,
      hourAngleDeg: hourAngleDeg
    };
  }

  function resolveLocalDateParts(dateInput, tzOffsetMinutes) {
    if (typeof dateInput === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(dateInput.trim())) {
      var parts = dateInput.trim().split('-');
      return {
        year: Number(parts[0]),
        month: Number(parts[1]),
        day: Number(parts[2])
      };
    }

    if (dateInput && typeof dateInput === 'object' && !(dateInput instanceof Date) &&
        Number.isFinite(dateInput.year) && Number.isFinite(dateInput.month) && Number.isFinite(dateInput.day)) {
      return {
        year: dateInput.year,
        month: dateInput.month,
        day: dateInput.day
      };
    }

    var d = dateInput instanceof Date ? dateInput : new Date(dateInput || Date.now());
    if (!Number.isFinite(d.getTime())) {
      d = new Date();
    }
    var shifted = new Date(d.getTime() + tzOffsetMinutes * 60000);
    return {
      year: shifted.getUTCFullYear(),
      month: shifted.getUTCMonth() + 1,
      day: shifted.getUTCDate()
    };
  }

  function makeUtcTimestampForLocalMinute(year, month, day, minutesOfDay, tzOffsetMinutes) {
    var localMidnightUtc = Date.UTC(year, month - 1, day, 0, 0, 0) - tzOffsetMinutes * 60000;
    return localMidnightUtc + minutesOfDay * 60000;
  }

  /**
   * Generate a full-day solar path (00:00..24:00) for given location and date.
   * Supports:
   *   getDailySunPath(lat, lon, date, stepMinutes, tzOffsetMinutes)
   *   getDailySunPath(lat, lon, date, { stepMinutes, tzOffsetMinutes })
   */
  function getDailySunPath(lat, lon, date, stepOrOptions, tzOffsetArg) {
    var safeLat = clampLat(lat);
    var safeLon = clampLon(lon);

    var stepMinutes = 10;
    var tzOffsetMinutes;

    if (stepOrOptions && typeof stepOrOptions === 'object') {
      if (Number.isFinite(stepOrOptions.stepMinutes) && stepOrOptions.stepMinutes > 0) {
        stepMinutes = stepOrOptions.stepMinutes;
      }
      if (Number.isFinite(stepOrOptions.tzOffsetMinutes)) {
        tzOffsetMinutes = stepOrOptions.tzOffsetMinutes;
      }
    } else {
      if (Number.isFinite(stepOrOptions) && stepOrOptions > 0) {
        stepMinutes = stepOrOptions;
      }
      if (Number.isFinite(tzOffsetArg)) {
        tzOffsetMinutes = tzOffsetArg;
      }
    }

    if (!Number.isFinite(tzOffsetMinutes)) {
      tzOffsetMinutes = Math.round(safeLon / 15) * 60;
    }

    var parts = resolveLocalDateParts(date, tzOffsetMinutes);
    var points = [];
    var aboveHorizonPoints = [];
    var hourlyPoints = [];

    var sunriseMinutes = null;
    var sunsetMinutes = null;
    var maxAlt = -999;
    var minAlt = 999;
    var noonMinutes = 720;
    var noonAzimuth = 180;

    var prevPoint = null;

    for (var m = 0; m <= 1440; m += stepMinutes) {
      var ts = makeUtcTimestampForLocalMinute(parts.year, parts.month, parts.day, m, tzOffsetMinutes);
      var ptDate = new Date(ts);
      var pos = getSolarPosition(safeLat, safeLon, ptDate);
      var pt = {
        minutesOfDay: m,
        timeLabel: m === 1440 ? '24:00' : formatMinutesHHMM(m),
        date: ptDate,
        azimuthDeg: pos.azimuthDeg,
        altitudeDeg: pos.altitudeDeg,
        isAboveHorizon: pos.altitudeDeg > 0
      };
      points.push(pt);

      if (pt.isAboveHorizon) {
        aboveHorizonPoints.push(pt);
      }

      if (pt.altitudeDeg > maxAlt) {
        maxAlt = pt.altitudeDeg;
        noonMinutes = m;
        noonAzimuth = pt.azimuthDeg;
      }
      if (pt.altitudeDeg < minAlt) {
        minAlt = pt.altitudeDeg;
      }

      if (prevPoint) {
        if (prevPoint.altitudeDeg <= 0 && pt.altitudeDeg > 0 && sunriseMinutes === null) {
          var fracRise = (0 - prevPoint.altitudeDeg) / (pt.altitudeDeg - prevPoint.altitudeDeg);
          sunriseMinutes = prevPoint.minutesOfDay + fracRise * (pt.minutesOfDay - prevPoint.minutesOfDay);
        }
        if (prevPoint.altitudeDeg > 0 && pt.altitudeDeg <= 0 && sunsetMinutes === null) {
          var fracSet = (0 - prevPoint.altitudeDeg) / (pt.altitudeDeg - prevPoint.altitudeDeg);
          sunsetMinutes = prevPoint.minutesOfDay + fracSet * (pt.minutesOfDay - prevPoint.minutesOfDay);
        }
      }
      prevPoint = pt;
    }

    // Refine solar noon to 1-minute resolution around the coarse maximum
    var refineStart = Math.max(0, noonMinutes - stepMinutes);
    var refineEnd = Math.min(1440, noonMinutes + stepMinutes);
    for (var rm = refineStart; rm <= refineEnd; rm += 1) {
      var rDate = new Date(makeUtcTimestampForLocalMinute(parts.year, parts.month, parts.day, rm, tzOffsetMinutes));
      var rPos = getSolarPosition(safeLat, safeLon, rDate);
      if (rPos.altitudeDeg > maxAlt) {
        maxAlt = rPos.altitudeDeg;
        noonMinutes = rm;
        noonAzimuth = rPos.azimuthDeg;
      }
    }

    // Generate exact hourly points (0..23)
    for (var h = 0; h < 24; h++) {
      var hMin = h * 60;
      var hDate = new Date(makeUtcTimestampForLocalMinute(parts.year, parts.month, parts.day, hMin, tzOffsetMinutes));
      var hPos = getSolarPosition(safeLat, safeLon, hDate);
      hourlyPoints.push({
        hour: h,
        minutesOfDay: hMin,
        timeLabel: formatMinutesHHMM(hMin),
        date: hDate,
        azimuthDeg: hPos.azimuthDeg,
        altitudeDeg: hPos.altitudeDeg,
        isAboveHorizon: hPos.altitudeDeg > 0
      });
    }

    var isPolarDay = minAlt > 0;
    var isPolarNight = maxAlt <= 0;

    return {
      dateString:
        parts.year +
        '-' +
        (parts.month < 10 ? '0' : '') +
        parts.month +
        '-' +
        (parts.day < 10 ? '0' : '') +
        parts.day,
      lat: safeLat,
      lon: safeLon,
      tzOffsetMinutes: tzOffsetMinutes,
      stepMinutes: stepMinutes,
      points: points,
      aboveHorizonPoints: aboveHorizonPoints,
      hourlyPoints: hourlyPoints,
      sunrise: sunriseMinutes !== null ? {
        minutesOfDay: sunriseMinutes,
        timeLabel: formatMinutesHHMM(sunriseMinutes),
        date: new Date(makeUtcTimestampForLocalMinute(parts.year, parts.month, parts.day, sunriseMinutes, tzOffsetMinutes))
      } : null,
      solarNoon: {
        minutesOfDay: noonMinutes,
        timeLabel: formatMinutesHHMM(noonMinutes),
        altitudeDeg: maxAlt,
        azimuthDeg: noonAzimuth,
        date: new Date(makeUtcTimestampForLocalMinute(parts.year, parts.month, parts.day, noonMinutes, tzOffsetMinutes))
      },
      sunset: sunsetMinutes !== null ? {
        minutesOfDay: sunsetMinutes,
        timeLabel: formatMinutesHHMM(sunsetMinutes),
        date: new Date(makeUtcTimestampForLocalMinute(parts.year, parts.month, parts.day, sunsetMinutes, tzOffsetMinutes))
      } : null,
      isPolarDay: isPolarDay,
      isPolarNight: isPolarNight
    };
  }

  return {
    clamp: clamp,
    normalizeDeg: normalizeDeg,
    formatMinutesHHMM: formatMinutesHHMM,
    getJulianDay: getJulianDay,
    getSolarPosition: getSolarPosition,
    getDailySunPath: getDailySunPath
  };
});
