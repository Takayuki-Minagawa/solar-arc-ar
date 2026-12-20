'use strict';

const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const WakeLock = require('../app/wake-lock.js');

describe('app/wake-lock.js - Async race protection & visibilitychange re-acquisition', () => {
  it('resolves false cleanly when Wake Lock API is unsupported', async () => {
    const mgr = WakeLock.createWakeLockManager({ navigatorObj: {}, documentObj: { visibilityState: 'visible' } });
    assert.equal(mgr.isSupported(), false);
    const ok = await mgr.acquire();
    assert.equal(ok, false);
    assert.equal(mgr.isActive(), false);
  });

  it('immediately releases a late-resolving sentinel if release() was called while acquire() was pending', async () => {
    let resolveReq;
    let releasedCount = 0;

    const fakeNav = {
      wakeLock: {
        request: () => new Promise((resolve) => { resolveReq = resolve; })
      }
    };
    const fakeDoc = {
      visibilityState: 'visible',
      addEventListener: () => {},
      removeEventListener: () => {}
    };

    const mgr = WakeLock.createWakeLockManager({ navigatorObj: fakeNav, documentObj: fakeDoc });
    const pendingAcquire = mgr.acquire();

    // Release before request resolves
    await mgr.release();

    // Now the stale request resolves
    resolveReq({
      released: false,
      addEventListener: () => {},
      release: async () => { releasedCount++; }
    });

    const acquired = await pendingAcquire;
    assert.equal(acquired, false);
    assert.equal(releasedCount, 1);
    assert.equal(mgr.isActive(), false);
  });

  it('re-acquires Wake Lock on visibilitychange back to visible', async () => {
    let requestCount = 0;
    let visHandler = null;
    let releaseHandler = null;

    const fakeNav = {
      wakeLock: {
        request: async () => {
          requestCount++;
          return {
            released: false,
            addEventListener: (ev, fn) => { if (ev === 'release') releaseHandler = fn; },
            release: async () => {}
          };
        }
      }
    };
    const fakeDoc = {
      visibilityState: 'visible',
      addEventListener: (ev, fn) => { if (ev === 'visibilitychange') visHandler = fn; },
      removeEventListener: () => {}
    };

    const mgr = WakeLock.createWakeLockManager({ navigatorObj: fakeNav, documentObj: fakeDoc });
    assert.equal(await mgr.acquire(), true);
    assert.equal(requestCount, 1);

    // Simulate OS releasing wake lock when tab goes hidden
    fakeDoc.visibilityState = 'hidden';
    releaseHandler();
    assert.equal(mgr.isActive(), false);

    // Simulate returning to foreground
    fakeDoc.visibilityState = 'visible';
    visHandler();
    await new Promise((r) => setTimeout(r, 10));
    assert.equal(requestCount, 2);
    assert.equal(mgr.isActive(), true);
  });
});
