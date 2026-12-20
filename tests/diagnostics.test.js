'use strict';

const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const Diagnostics = require('../diagnostics.js');

describe('diagnostics.js - HTTPS, iOS/Android orientation branching, GPS fallback, and profile generation', () => {
  it('checks HTTPS and localhost secure contexts accurately', () => {
    assert.equal(Diagnostics.checkHttpsContext({ isSecureContext: true, location: { protocol: 'https:', hostname: 'example.com' } }).ok, true);
    assert.equal(Diagnostics.checkHttpsContext({ isSecureContext: false, location: { protocol: 'http:', hostname: 'localhost' } }).ok, true);
    assert.equal(Diagnostics.checkHttpsContext({ isSecureContext: false, location: { protocol: 'http:', hostname: '192.168.1.5' } }).ok, false);
  });

  it('branches cleanly for iOS requestPermission vs Android standard orientation', async () => {
    const iosWin = {
      isSecureContext: true,
      location: { protocol: 'https:', hostname: 'example.com' },
      DeviceOrientationEvent: {
        requestPermission: async () => 'granted'
      }
    };
    const iosCap = Diagnostics.detectOrientationCapability(iosWin);
    assert.equal(iosCap.needsIosPermission, true);
    const iosRes = await Diagnostics.requestOrientationPermission(iosWin);
    assert.equal(iosRes.ok, true);
    assert.equal(iosRes.source, 'ios-permission');

    const androidWin = {
      isSecureContext: true,
      location: { protocol: 'https:', hostname: 'example.com' },
      DeviceOrientationEvent: function () {}
    };
    const andCap = Diagnostics.detectOrientationCapability(androidWin);
    assert.equal(andCap.needsIosPermission, false);
    assert.equal(andCap.supported, true);
    const andRes = await Diagnostics.requestOrientationPermission(androidWin);
    assert.equal(andRes.ok, true);
    assert.equal(andRes.source, 'standard');
  });

  it('falls back to Tokyo city preset when GPS is denied while still enabling AR if camera & orientation work', async () => {
    let trackStopped = false;
    const fakeWin = {
      isSecureContext: true,
      location: { protocol: 'https:', hostname: 'example.com' },
      DeviceOrientationEvent: function () {}
    };
    const fakeNav = {
      mediaDevices: {
        getUserMedia: async () => ({
          getTracks: () => [{ stop: () => { trackStopped = true; } }]
        })
      },
      geolocation: {
        getCurrentPosition: (_ok, err) => err({ code: 1 })
      }
    };

    const { results, profile } = await Diagnostics.runSensorDiagnostics({
      windowObj: fakeWin,
      navigatorObj: fakeNav
    });

    assert.equal(trackStopped, true, 'Camera probe must stop tracks immediately');
    assert.equal(results.gps.ok, false);
    assert.equal(profile.arCapable, true);
    assert.equal(profile.mode, 'ar');
    assert.equal(profile.location.cityId, 'tokyo');
  });

  it('falls back to simulator mode on desktop without orientation/camera', async () => {
    const { profile } = await Diagnostics.runSensorDiagnostics({
      windowObj: { isSecureContext: true, location: { protocol: 'https:', hostname: 'example.com' } },
      navigatorObj: {}
    });
    assert.equal(profile.arCapable, false);
    assert.equal(profile.mode, 'simulator');
    assert.equal(profile.location.cityId, 'tokyo');
  });
});
