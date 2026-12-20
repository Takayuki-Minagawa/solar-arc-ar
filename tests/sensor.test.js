'use strict';

const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const Sensor = require('../app/sensor.js');

describe('app/sensor.js - Orientation conversion & circular smoothing', () => {
  it('extracts iOS webkitCompassHeading and pitch accurately', () => {
    const res = Sensor.extractOrientationFromEvent({
      webkitCompassHeading: 182.5,
      webkitCompassAccuracy: 10,
      beta: 115,
      gamma: -5
    }, 0);

    assert.equal(res.source, 'ios-compass');
    assert.ok(Math.abs(res.headingDeg - 182.5) < 1e-6);
    assert.ok(Math.abs(res.pitchDeg - 25) < 1e-6);
    assert.equal(res.accuracy, 10);
  });

  it('extracts Android W3C rear-camera azimuth and pitch from alpha/beta/gamma', () => {
    // Upright portrait facing North: alpha=0, beta=90, gamma=0
    const north = Sensor.extractOrientationFromEvent({ alpha: 0, beta: 90, gamma: 0, absolute: true }, 0);
    assert.equal(north.source, 'android-absolute');
    assert.ok(Math.min(north.headingDeg, 360 - north.headingDeg) < 0.5, `Expected ~0°, got ${north.headingDeg}`);
    assert.ok(Math.abs(north.pitchDeg) < 0.5, `Expected ~0° pitch, got ${north.pitchDeg}`);

    // Upright portrait facing East: alpha=270, beta=90, gamma=0
    const east = Sensor.extractOrientationFromEvent({ alpha: 270, beta: 90, gamma: 0, absolute: true }, 0);
    assert.ok(Math.abs(east.headingDeg - 90) < 0.5, `Expected ~90°, got ${east.headingDeg}`);

    // Tilted 30° skyward facing North: alpha=0, beta=120, gamma=0
    const tilted = Sensor.extractOrientationFromEvent({ alpha: 0, beta: 120, gamma: 0, absolute: true }, 0);
    assert.ok(Math.abs(tilted.pitchDeg - 30) < 0.5, `Expected ~30° pitch, got ${tilted.pitchDeg}`);
  });

  it('smooths 359°/1° transitions and normalizes manual heading offset to [0, 360)', () => {
    const smoother = Sensor.createOrientationSmoother(0.5);
    smoother.update({ headingDeg: 359, pitchDeg: 10, rollDeg: 0, source: 'ios-compass', accuracy: 5 }, 0);
    const out = smoother.update({ headingDeg: 1, pitchDeg: 20, rollDeg: 0, source: 'ios-compass', accuracy: 5 }, 20);

    const rawDist = Math.min(out.rawHeadingDeg, 360 - out.rawHeadingDeg);
    assert.ok(rawDist < 0.1, `Expected rawHeading near 0°, got ${out.rawHeadingDeg}`);
    assert.ok(Math.abs(out.azimuthDeg - 20) < 0.1, `Expected calibrated azimuth ~20°, got ${out.azimuthDeg}`);
    assert.ok(Math.abs(out.pitchDeg - 15) < 0.1);
  });
});
