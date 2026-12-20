(function (root, factory) {
  'use strict';
  var analysis = typeof module !== 'undefined' && module.exports ? require('./analysis.js') : root.SunpathAnalysis;
  var api = factory(analysis);
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  } else {
    root.SunpathSensor = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (Analysis) {
  'use strict';

  var DEG2RAD = Math.PI / 180;
  var RAD2DEG = 180 / Math.PI;

  function clamp(val, min, max) {
    return Analysis.clamp(val, min, max);
  }

  function normalizeAzimuth(deg) {
    return Analysis.normalizeAzimuth(deg);
  }

  /**
   * Extract rear-camera viewing azimuth (0=N, 90=E, 180=S, 270=W), pitch (-90..90),
   * and roll from a DeviceOrientationEvent across iOS Safari and Android Chrome.
   */
  function extractOrientationFromEvent(event, screenAngleDeg) {
    if (!event) return null;
    var screenAngle = Number.isFinite(screenAngleDeg) ? screenAngleDeg : 0;

    // 1. iOS Safari: webkitCompassHeading gives true/magnetic heading clockwise from North
    if (typeof event.webkitCompassHeading === 'number' && Number.isFinite(event.webkitCompassHeading)) {
      var iosHeading = normalizeAzimuth(event.webkitCompassHeading + screenAngle);
      var beta = Number.isFinite(event.beta) ? event.beta : 90;
      var gamma = Number.isFinite(event.gamma) ? event.gamma : 0;
      // Portrait upright = beta ~90 (horizon = 0 deg pitch), tilted skyward = beta > 90
      var iosPitch = clamp(beta - 90, -89, 89);
      var iosRoll = clamp(-gamma, -90, 90);
      return {
        headingDeg: iosHeading,
        pitchDeg: iosPitch,
        rollDeg: iosRoll,
        source: 'ios-compass',
        accuracy: typeof event.webkitCompassAccuracy === 'number' ? event.webkitCompassAccuracy : null
      };
    }

    // 2. Android / W3C DeviceOrientation (alpha, beta, gamma)
    if (typeof event.alpha !== 'number' || !Number.isFinite(event.alpha)) {
      return null;
    }

    var a = event.alpha * DEG2RAD;
    var b = (Number.isFinite(event.beta) ? event.beta : 90) * DEG2RAD;
    var g = (Number.isFinite(event.gamma) ? event.gamma : 0) * DEG2RAD;

    var sinA = Math.sin(a);
    var cosA = Math.cos(a);
    var sinB = Math.sin(b);
    var cosB = Math.cos(b);
    var sinG = Math.sin(g);
    var cosG = Math.cos(g);

    // W3C intrinsic Z-X'-Y'' rotation matrix applied to rear camera direction (0, 0, -1)
    // World ENU: X = East, Y = North, Z = Up
    var vx = -(cosA * sinG + sinA * sinB * cosG);
    var vy = -(sinA * sinG - cosA * sinB * cosG);
    var vz = -(cosB * cosG);

    var horizLen = Math.hypot(vx, vy);
    var headingDeg;
    if (horizLen < 0.1) {
      // Phone is nearly flat (pointing straight up or down): fallback to alpha compass heading
      headingDeg = normalizeAzimuth(360 - event.alpha + screenAngle);
    } else {
      headingDeg = normalizeAzimuth(Math.atan2(vx, vy) * RAD2DEG);
    }

    var pitchDeg = clamp(Math.asin(clamp(vz, -1, 1)) * RAD2DEG, -89, 89);
    var rollDeg = clamp(-(Number.isFinite(event.gamma) ? event.gamma : 0), -90, 90);

    return {
      headingDeg: headingDeg,
      pitchDeg: pitchDeg,
      rollDeg: rollDeg,
      source: event.absolute ? 'android-absolute' : 'device-orientation',
      accuracy: null
    };
  }

  /**
   * Low-pass orientation smoother using circular mean for azimuth and linear EMA for pitch/roll.
   */
  function createOrientationSmoother(alpha) {
    var factor = clamp(alpha === undefined ? 0.22 : alpha, 0.01, 1);
    var heading = null;
    var pitch = null;
    var roll = null;

    return {
      reset: function () {
        heading = null;
        pitch = null;
        roll = null;
      },
      update: function (sample, headingOffsetDeg) {
        if (!sample) return null;
        heading = Analysis.smoothAzimuthDeg(heading, sample.headingDeg, factor);
        pitch = pitch === null ? sample.pitchDeg : pitch + factor * (sample.pitchDeg - pitch);
        roll = roll === null ? sample.rollDeg : roll + factor * (sample.rollDeg - roll);

        var calibratedHeading = Analysis.applyHeadingOffset(heading, headingOffsetDeg || 0);
        return {
          rawHeadingDeg: heading,
          azimuthDeg: calibratedHeading,
          pitchDeg: clamp(pitch, -89, 89),
          rollDeg: clamp(roll, -90, 90),
          source: sample.source,
          accuracy: sample.accuracy
        };
      }
    };
  }

  /**
   * Browser sensor controller managing rear camera, DeviceOrientation, and Geolocation.
   */
  function createSensorController(options) {
    var opts = options || {};
    var win = opts.windowObj || (typeof window !== 'undefined' ? window : null);
    var nav = opts.navigatorObj || (typeof navigator !== 'undefined' ? navigator : null);

    var stream = null;
    var videoElement = null;
    var orientationListener = null;
    var absoluteEventSeen = false;
    var orientationActive = false;
    var headingOffsetDeg = 0;
    var smoother = createOrientationSmoother(opts.smoothingAlpha || 0.22);

    function getScreenAngle() {
      if (win && win.screen && win.screen.orientation && Number.isFinite(win.screen.orientation.angle)) {
        return win.screen.orientation.angle;
      }
      if (win && Number.isFinite(win.orientation)) {
        return win.orientation;
      }
      return 0;
    }

    function startCamera(videoEl) {
      if (!nav || !nav.mediaDevices || typeof nav.mediaDevices.getUserMedia !== 'function') {
        return Promise.resolve({ ok: false, reason: 'unsupported' });
      }
      stopCamera();
      videoElement = videoEl || null;

      var constraints = {
        audio: false,
        video: {
          facingMode: { ideal: 'environment' },
          width: { ideal: 1280 },
          height: { ideal: 720 }
        }
      };

      return nav.mediaDevices.getUserMedia(constraints).then(function (mediaStream) {
        stream = mediaStream;
        if (videoElement) {
          videoElement.srcObject = mediaStream;
          videoElement.setAttribute('playsinline', '');
          videoElement.muted = true;
          var playPromise = typeof videoElement.play === 'function' ? videoElement.play() : null;
          if (playPromise && typeof playPromise.catch === 'function') {
            playPromise.catch(function () {});
          }
        }
        return { ok: true, stream: mediaStream };
      }).catch(function (err) {
        return { ok: false, reason: err && err.name ? err.name : 'denied', error: err };
      });
    }

    function stopCamera() {
      if (stream && typeof stream.getTracks === 'function') {
        var tracks = stream.getTracks();
        for (var i = 0; i < tracks.length; i++) {
          if (tracks[i] && typeof tracks[i].stop === 'function') {
            tracks[i].stop();
          }
        }
      }
      stream = null;
      if (videoElement) {
        try {
          videoElement.srcObject = null;
        } catch (e) {}
      }
    }

    function startOrientation(onUpdate) {
      if (!win || typeof win.addEventListener !== 'function') {
        return false;
      }
      stopOrientation();
      smoother.reset();
      absoluteEventSeen = false;

      orientationListener = function (event) {
        var isAbs = event && (event.type === 'deviceorientationabsolute' || event.absolute === true);
        if (isAbs) {
          absoluteEventSeen = true;
        } else if (absoluteEventSeen && !(typeof event.webkitCompassHeading === 'number')) {
          return; // Prefer absolute orientation once seen on Android
        }

        var raw = extractOrientationFromEvent(event, getScreenAngle());
        if (!raw) return;
        var smoothed = smoother.update(raw, headingOffsetDeg);
        if (smoothed && typeof onUpdate === 'function') {
          onUpdate(smoothed);
        }
      };

      win.addEventListener('deviceorientationabsolute', orientationListener, true);
      win.addEventListener('deviceorientation', orientationListener, true);
      orientationActive = true;
      return true;
    }

    function stopOrientation() {
      if (win && orientationListener && typeof win.removeEventListener === 'function') {
        win.removeEventListener('deviceorientationabsolute', orientationListener, true);
        win.removeEventListener('deviceorientation', orientationListener, true);
      }
      orientationListener = null;
      orientationActive = false;
    }

    function requestLocation(timeoutMs) {
      if (!nav || !nav.geolocation || typeof nav.geolocation.getCurrentPosition !== 'function') {
        return Promise.resolve({ ok: false, reason: 'unsupported' });
      }
      return new Promise(function (resolve) {
        nav.geolocation.getCurrentPosition(
          function (pos) {
            resolve({
              ok: true,
              lat: pos.coords.latitude,
              lon: pos.coords.longitude,
              accuracy: pos.coords.accuracy
            });
          },
          function (err) {
            resolve({
              ok: false,
              reason: err && err.code === 1 ? 'denied' : 'unavailable',
              error: err
            });
          },
          {
            enableHighAccuracy: true,
            timeout: timeoutMs || 8000,
            maximumAge: 60000
          }
        );
      });
    }

    function setHeadingOffset(deg) {
      headingOffsetDeg = clamp(Number(deg) || 0, -180, 180);
      return headingOffsetDeg;
    }

    function getHeadingOffset() {
      return headingOffsetDeg;
    }

    function stopAll() {
      stopCamera();
      stopOrientation();
    }

    return {
      startCamera: startCamera,
      stopCamera: stopCamera,
      isCameraActive: function () { return Boolean(stream); },
      startOrientation: startOrientation,
      stopOrientation: stopOrientation,
      isOrientationActive: function () { return orientationActive; },
      requestLocation: requestLocation,
      setHeadingOffset: setHeadingOffset,
      getHeadingOffset: getHeadingOffset,
      stopAll: stopAll
    };
  }

  return {
    extractOrientationFromEvent: extractOrientationFromEvent,
    createOrientationSmoother: createOrientationSmoother,
    createSensorController: createSensorController
  };
});
