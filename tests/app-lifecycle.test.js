'use strict';

const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const App = require('../app/app.js');

describe('app/app.js - Lifecycle management (tab switch, visibilitychange, pagehide, simulator fallback)', () => {
  function makeMocks(cameraSucceeds = true) {
    const calls = { startCam: 0, stopCam: 0, startOrient: 0, stopOrient: 0, wakeAcquire: 0, wakeRelease: 0 };
    const sensor = {
      startCamera: async () => {
        calls.startCam++;
        return cameraSucceeds ? { ok: true } : { ok: false, reason: 'NotAllowedError' };
      },
      stopCamera: () => { calls.stopCam++; },
      startOrientation: () => { calls.startOrient++; return true; },
      stopOrientation: () => { calls.stopOrient++; }
    };
    const wakeLock = {
      acquire: async () => { calls.wakeAcquire++; return true; },
      release: async () => { calls.wakeRelease++; return true; }
    };
    return { calls, sensor, wakeLock };
  }

  it('releases camera, orientation sensor, and Wake Lock when switching from AR tab to Analysis tab', async () => {
    const { calls, sensor, wakeLock } = makeMocks(true);
    const lc = App.createLifecycleController({ sensor, wakeLock, initialMode: 'ar' });

    const res = await lc.activateAr({}, () => {});
    assert.equal(res.ok, true);
    assert.equal(lc.getState().arRunning, true);
    assert.equal(calls.startCam, 1);
    assert.equal(calls.startOrient, 1);
    assert.equal(calls.wakeAcquire, 1);

    lc.handleTabChange('analysis');
    assert.equal(lc.getState().arRunning, false);
    assert.equal(calls.stopCam, 1);
    assert.equal(calls.stopOrient, 1);
    assert.equal(calls.wakeRelease, 1);
  });

  it('suspends sensors on visibilitychange=hidden and pagehide', async () => {
    const { calls, sensor, wakeLock } = makeMocks(true);
    const lc = App.createLifecycleController({ sensor, wakeLock, initialMode: 'ar' });

    await lc.activateAr({}, () => {});
    lc.handleVisibilityChange('hidden');
    assert.equal(lc.getState().arRunning, false);
    assert.equal(calls.stopCam, 1);
    assert.equal(calls.stopOrient, 1);
    assert.equal(calls.wakeRelease, 1);

    lc.handleVisibilityChange('visible');
    await lc.activateAr({}, () => {});
    assert.equal(lc.getState().arRunning, true);

    lc.handlePageHide();
    assert.equal(lc.getState().arRunning, false);
    assert.equal(calls.stopCam, 2);
    assert.equal(calls.wakeRelease, 2);
  });

  it('falls back cleanly to simulator mode when camera activation fails', async () => {
    const { calls, sensor, wakeLock } = makeMocks(false);
    const lc = App.createLifecycleController({ sensor, wakeLock, initialMode: 'ar' });

    const res = await lc.activateAr({}, () => {});
    assert.equal(res.ok, false);
    assert.equal(lc.getState().mode, 'simulator');
    assert.equal(lc.getState().arRunning, false);
    assert.equal(calls.startOrient, 0);
    assert.equal(calls.wakeAcquire, 0);
  });
});
