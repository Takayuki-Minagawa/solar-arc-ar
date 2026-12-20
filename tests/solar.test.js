'use strict';

const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const Solar = require('../app/solar.js');

const TOKYO = { lat: 35.6812, lon: 139.7671, tz: 540 };

describe('app/solar.js - Astronomical solar position accuracy', () => {
  it('computes Tokyo Vernal Equinox (2026-03-20) solar noon within ±1.0° of theoretical', () => {
    const path = Solar.getDailySunPath(TOKYO.lat, TOKYO.lon, '2026-03-20', {
      stepMinutes: 5,
      tzOffsetMinutes: TOKYO.tz
    });
    // Theoretical noon altitude ≈ 90 - 35.68 = 54.32°
    assert.ok(Math.abs(path.solarNoon.altitudeDeg - 54.3) <= 1.0, `Got ${path.solarNoon.altitudeDeg}`);
    assert.ok(Math.abs(path.solarNoon.azimuthDeg - 180) <= 2.5, `Got azimuth ${path.solarNoon.azimuthDeg}`);
    assert.ok(path.sunrise && path.sunset, 'Expected valid sunrise and sunset');
    const dayHours = (path.sunset.minutesOfDay - path.sunrise.minutesOfDay) / 60;
    assert.ok(dayHours > 11.5 && dayHours < 12.6, `Expected ~12h daylight, got ${dayHours}`);
  });

  it('computes Tokyo Summer Solstice (2026-06-21) solar noon within ±1.0° of theoretical', () => {
    const path = Solar.getDailySunPath(TOKYO.lat, TOKYO.lon, '2026-06-21', {
      stepMinutes: 5,
      tzOffsetMinutes: TOKYO.tz
    });
    // Theoretical noon altitude ≈ 90 - (35.68 - 23.44) = 77.76°
    assert.ok(Math.abs(path.solarNoon.altitudeDeg - 77.7) <= 1.0, `Got ${path.solarNoon.altitudeDeg}`);
    assert.ok(Math.abs(path.solarNoon.azimuthDeg - 180) <= 3.0, `Got azimuth ${path.solarNoon.azimuthDeg}`);
    const dayHours = (path.sunset.minutesOfDay - path.sunrise.minutesOfDay) / 60;
    assert.ok(dayHours > 14.0 && dayHours < 15.0, `Expected ~14.5h daylight, got ${dayHours}`);
  });

  it('computes Tokyo Winter Solstice (2026-12-22) solar noon within ±1.0° of theoretical', () => {
    const path = Solar.getDailySunPath(TOKYO.lat, TOKYO.lon, '2026-12-22', {
      stepMinutes: 5,
      tzOffsetMinutes: TOKYO.tz
    });
    // Theoretical noon altitude ≈ 90 - (35.68 + 23.44) = 30.88°
    assert.ok(Math.abs(path.solarNoon.altitudeDeg - 30.9) <= 1.0, `Got ${path.solarNoon.altitudeDeg}`);
    assert.ok(Math.abs(path.solarNoon.azimuthDeg - 180) <= 2.5, `Got azimuth ${path.solarNoon.azimuthDeg}`);
    const dayHours = (path.sunset.minutesOfDay - path.sunrise.minutesOfDay) / 60;
    assert.ok(dayHours > 9.3 && dayHours < 10.2, `Expected ~9.7h daylight, got ${dayHours}`);
  });

  it('handles polar day, polar night, equator, leap day, and out-of-range latitudes without NaN', () => {
    const arcticSummer = Solar.getDailySunPath(78.0, 15.0, '2026-06-21', { stepMinutes: 30, tzOffsetMinutes: 60 });
    assert.equal(arcticSummer.isPolarDay, true);
    assert.equal(arcticSummer.isPolarNight, false);
    assert.ok(Number.isFinite(arcticSummer.solarNoon.altitudeDeg));

    const arcticWinter = Solar.getDailySunPath(78.0, 15.0, '2026-12-22', { stepMinutes: 30, tzOffsetMinutes: 60 });
    assert.equal(arcticWinter.isPolarNight, true);
    assert.equal(arcticWinter.sunrise, null);
    assert.equal(arcticWinter.sunset, null);

    const leapPos = Solar.getSolarPosition(0, 0, new Date('2024-02-29T12:00:00Z'));
    assert.ok(Number.isFinite(leapPos.altitudeDeg));
    assert.ok(Number.isFinite(leapPos.azimuthDeg));

    const clampedPos = Solar.getSolarPosition(120, -400, new Date('2026-06-21T03:00:00Z'));
    assert.ok(Number.isFinite(clampedPos.altitudeDeg));
    assert.ok(clampedPos.azimuthDeg >= 0 && clampedPos.azimuthDeg < 360);
  });
});
