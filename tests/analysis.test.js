'use strict';

const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const Analysis = require('../app/analysis.js');

const TOKYO = { lat: 35.6812, lon: 139.7671, tz: 540 };

describe('app/analysis.js - Projection, skyline, azimuth smoothing, and sunshine hours', () => {
  it('projects a sky point directly in front of the camera to the exact viewport center and clips points behind', () => {
    const camera = { azimuthDeg: 180, pitchDeg: 30, rollDeg: 0, fovVDeg: 60 };
    const viewport = { width: 400, height: 500 };

    const center = Analysis.projectSkyPointToScreen({ azimuthDeg: 180, altitudeDeg: 30 }, camera, viewport);
    assert.equal(center.visible, true);
    assert.equal(center.inViewport, true);
    assert.ok(Math.abs(center.x - 200) < 1e-6);
    assert.ok(Math.abs(center.y - 250) < 1e-6);

    // Point to the right (looking South, West=200° is to the right)
    const rightPt = Analysis.projectSkyPointToScreen({ azimuthDeg: 200, altitudeDeg: 30 }, camera, viewport);
    assert.equal(rightPt.visible, true);
    assert.ok(rightPt.x > 200, `Expected x > 200, got ${rightPt.x}`);

    // Point higher in altitude projects upward (smaller y)
    const upPt = Analysis.projectSkyPointToScreen({ azimuthDeg: 180, altitudeDeg: 45 }, camera, viewport);
    assert.equal(upPt.visible, true);
    assert.ok(upPt.y < 250, `Expected y < 250, got ${upPt.y}`);

    // Point directly behind camera (North, -30°) must be clipped
    const backPt = Analysis.projectSkyPointToScreen({ azimuthDeg: 0, altitudeDeg: -30 }, camera, viewport);
    assert.equal(backPt.visible, false);
    assert.equal(backPt.x, null);
    assert.equal(backPt.y, null);
  });

  it('smooths azimuth angles across the 359° / 1° boundary without jumping through 180°', () => {
    const avg = Analysis.smoothAzimuthDeg(359, 1, 0.5);
    const distFromZero = Math.min(avg, 360 - avg);
    assert.ok(distFromZero < 0.01, `Expected ~0°, got ${avg}`);

    const step = Analysis.smoothAzimuthDeg(355, 5, 0.25);
    assert.ok(step > 356 || step < 1, `Expected near 357.5°, got ${step}`);

    assert.equal(Analysis.applyHeadingOffset(350, 25), 15);
    assert.equal(Analysis.applyHeadingOffset(10, -30), 340);
  });

  it('interpolates 72-bin skyline across 355°..0° wrap cleanly', () => {
    let sky = Analysis.createEmptySkyline(72);
    sky = Analysis.recordSkylinePoint(sky, 355, 20);
    sky = Analysis.recordSkylinePoint(sky, 0, 40);
    const mid = Analysis.getSkylineAltitude(sky, 357.5);
    assert.ok(Math.abs(mid - 30) < 1e-6, `Expected 30°, got ${mid}`);
  });

  it('computes exact sunshine hours for 0° flat horizon, 90° full obstruction, and 45° south building', () => {
    const flatSky = Analysis.createEmptySkyline(72);
    const flatWinter = Analysis.calculateSunshineHours(TOKYO.lat, TOKYO.lon, '2026-12-22', flatSky, {
      stepMinutes: 5,
      tzOffsetMinutes: TOKYO.tz
    });
    assert.equal(flatWinter.actualHours, flatWinter.theoreticalHours);
    assert.equal(flatWinter.obstructionRatePct, 0);

    const blockedSky = new Array(72).fill(90);
    const blockedRes = Analysis.calculateSunshineHours(TOKYO.lat, TOKYO.lon, '2026-06-21', blockedSky, {
      stepMinutes: 5,
      tzOffsetMinutes: TOKYO.tz
    });
    assert.equal(blockedRes.actualHours, 0);
    assert.equal(blockedRes.obstructionRatePct, 100);

    // Place a 45° tall building on South sector (150°..210°)
    const southBldg = Analysis.createEmptySkyline(72);
    for (let az = 150; az <= 210; az += 5) {
      southBldg[Math.round(az / 5) % 72] = 45;
    }

    const winterWithBldg = Analysis.calculateSunshineHours(TOKYO.lat, TOKYO.lon, '2026-12-22', southBldg, {
      stepMinutes: 5,
      tzOffsetMinutes: TOKYO.tz
    });
    const summerWithBldg = Analysis.calculateSunshineHours(TOKYO.lat, TOKYO.lon, '2026-06-21', southBldg, {
      stepMinutes: 5,
      tzOffsetMinutes: TOKYO.tz
    });

    // Winter solstice sun in Tokyo peaks at ~30.9° (<45°), so south building blocks a huge portion
    assert.ok(winterWithBldg.obstructionRatePct > 40, `Expected >40% winter blockage, got ${winterWithBldg.obstructionRatePct}%`);
    // Summer solstice sun peaks at ~77.7° (>45°) while passing 150°..210°, so practically zero blockage!
    assert.ok(summerWithBldg.obstructionRatePct < 5, `Expected <5% summer blockage, got ${summerWithBldg.obstructionRatePct}%`);
  });

  it('projects polar sunpath coordinates for both South-up and North-up modes', () => {
    const zenith = Analysis.projectSkyPointToPolar({ azimuthDeg: 180, altitudeDeg: 90 }, {
      centerX: 150, centerY: 150, radius: 120, orientation: 'south'
    });
    assert.ok(Math.abs(zenith.x - 150) < 1e-6);
    assert.ok(Math.abs(zenith.y - 150) < 1e-6);

    const southTop = Analysis.projectSkyPointToPolar({ azimuthDeg: 180, altitudeDeg: 0 }, {
      centerX: 150, centerY: 150, radius: 120, orientation: 'south'
    });
    assert.ok(Math.abs(southTop.x - 150) < 1e-6);
    assert.ok(Math.abs(southTop.y - 30) < 1e-6);

    const northTop = Analysis.projectSkyPointToPolar({ azimuthDeg: 0, altitudeDeg: 0 }, {
      centerX: 150, centerY: 150, radius: 120, orientation: 'north'
    });
    assert.ok(Math.abs(northTop.x - 150) < 1e-6);
    assert.ok(Math.abs(northTop.y - 30) < 1e-6);
  });
});
