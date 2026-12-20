(function (root, factory) {
  'use strict';
  var api = factory();
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  } else {
    root.SunpathWakeLock = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  function createWakeLockManager(options) {
    var opts = options || {};
    var nav = opts.navigatorObj !== undefined
      ? opts.navigatorObj
      : (typeof navigator !== 'undefined' ? navigator : null);
    var doc = opts.documentObj !== undefined
      ? opts.documentObj
      : (typeof document !== 'undefined' ? document : null);
    var onStatusChange = typeof opts.onStatusChange === 'function' ? opts.onStatusChange : function () {};

    var sentinel = null;
    var wantLock = false;
    var requestGeneration = 0;
    var listeningVisibility = false;

    function isSupported() {
      return Boolean(nav && nav.wakeLock && typeof nav.wakeLock.request === 'function');
    }

    function isActive() {
      return Boolean(sentinel && !sentinel.released);
    }

    function detachVisibilityListener() {
      if (listeningVisibility && doc && typeof doc.removeEventListener === 'function') {
        doc.removeEventListener('visibilitychange', handleVisibilityChange);
        listeningVisibility = false;
      }
    }

    function attachVisibilityListener() {
      if (!listeningVisibility && doc && typeof doc.addEventListener === 'function') {
        doc.addEventListener('visibilitychange', handleVisibilityChange);
        listeningVisibility = true;
      }
    }

    function handleVisibilityChange() {
      if (!doc) return;
      if (doc.visibilityState === 'visible' && wantLock && !isActive()) {
        acquire();
      }
    }

    function acquire() {
      wantLock = true;
      attachVisibilityListener();

      if (!isSupported()) {
        onStatusChange({ supported: false, active: false });
        return Promise.resolve(false);
      }

      if (doc && doc.visibilityState && doc.visibilityState !== 'visible') {
        onStatusChange({ supported: true, active: false });
        return Promise.resolve(false);
      }

      if (isActive()) {
        return Promise.resolve(true);
      }

      var myGen = ++requestGeneration;

      return nav.wakeLock.request('screen').then(function (lock) {
        // Guard against async race: release() or a newer acquire() happened while pending
        if (!wantLock || myGen !== requestGeneration) {
          if (lock && typeof lock.release === 'function') {
            return Promise.resolve(lock.release()).catch(function () {}).then(function () {
              return false;
            });
          }
          return false;
        }

        sentinel = lock;
        if (lock && typeof lock.addEventListener === 'function') {
          lock.addEventListener('release', function () {
            if (sentinel === lock) {
              sentinel = null;
              onStatusChange({ supported: true, active: false });
            }
          });
        }

        onStatusChange({ supported: true, active: true });
        return true;
      }).catch(function () {
        if (myGen === requestGeneration) {
          onStatusChange({ supported: true, active: false });
        }
        return false;
      });
    }

    function release() {
      wantLock = false;
      requestGeneration++;
      detachVisibilityListener();

      var current = sentinel;
      sentinel = null;

      if (current && typeof current.release === 'function' && !current.released) {
        return Promise.resolve(current.release()).catch(function () {}).then(function () {
          onStatusChange({ supported: isSupported(), active: false });
          return true;
        });
      }

      onStatusChange({ supported: isSupported(), active: false });
      return Promise.resolve(true);
    }

    return {
      isSupported: isSupported,
      isActive: isActive,
      acquire: acquire,
      release: release
    };
  }

  return {
    createWakeLockManager: createWakeLockManager
  };
});
