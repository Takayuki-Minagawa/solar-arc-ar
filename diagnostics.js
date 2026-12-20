(function (root, factory) {
  'use strict';
  var api = factory();
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  } else {
    root.SunpathDiagnostics = api;
    if (typeof document !== 'undefined') {
      document.addEventListener('DOMContentLoaded', function () {
        api.initDiagnosticsPage();
      });
    }
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  var PROFILE_KEY = 'sunpath_profile';
  var THEME_KEY = 'sunpath_theme';
  var LANG_KEY = 'sunpath_lang';

  var DEFAULT_FALLBACK_CITY = {
    cityId: 'tokyo',
    nameJa: '東京',
    nameEn: 'Tokyo',
    lat: 35.6812,
    lon: 139.7671,
    tzOffsetMinutes: 540
  };

  var I18N = {
    ja: {
      appTitle: '太陽軌道 ARビューア',
      appSubtitle: '天空日照グラフツール v0.1.0',
      overviewTitle: 'アプリ概要',
      overviewDesc: 'スマートフォンのカメラ・方位センサーとオフライン天文計算を組み合わせ、夏至・冬至・春分秋分・本日の太陽軌道をAR表示し、周辺建物の影を考慮したサンパス図と月別日照時間グラフを作成します。',
      feat1: '完全ローカル計算：カメラ映像・GPS・スカイラインは外部送信されません',
      feat2: '手動方位オフセット・実太陽ワンタップ較正で磁気誤差を補正',
      feat3: 'PCやセンサー非対応端末でもシミュレータモード＆デモ建物データで検証可能',
      disclaimerHead: '免責事項（必読）：',
      disclaimerBody: '本アプリは簡易的な日照確認・参考用途です。特に鉄筋コンクリート造や鉄骨付近では磁気コンパスに大きな誤差が生じるため、手動方位較正を併用してください。法的日影規制や正確な採光計算には専門CAD・日影計算ソフトを使用してください。',
      consentTitle: '利用規約・プライバシー同意',
      termsLink: '利用規約を読む',
      privacyLink: 'プライバシーポリシーを読む',
      agreeLabel: '利用規約・プライバシーポリシーおよび免責事項を確認し同意します。',
      startDiagBtn: 'センサーチェック開始',
      diagTitle: 'センサー・権限チェック',
      checkHttps: 'HTTPS / セキュア環境',
      checkOrientation: '方位・傾きセンサー',
      checkCamera: '背面カメラ',
      checkGps: 'GPS位置情報（任意）',
      statusPending: '未実施',
      statusChecking: '確認中...',
      statusOk: 'OK',
      statusOptional: '都市プリセット',
      statusFail: '非対応/拒否',
      statusInitial: '規約に同意後、「センサーチェック開始」または「サンパス・シミュレータモードで進む」を選択してください。',
      statusArReady: 'AR計測の準備が整いました。「ARビューへ進む」を押してください。',
      statusFallback: '一部のセンサーが利用できません。シミュレータモードで全分析機能を利用できます。',
      proceedArBtn: 'ARビューへ進む',
      proceedSimBtn: 'サンパス・シミュレータモードで進む（PC・カメラ不要）'
    },
    en: {
      appTitle: 'Sunpath AR Viewer',
      appSubtitle: 'Sky Daylight Chart Tool v0.1.0',
      overviewTitle: 'Overview',
      overviewDesc: 'Combines camera, compass/orientation sensors, and offline solar astronomy to overlay seasonal sun paths in AR and generate polar sunpath diagrams and monthly sunshine charts.',
      feat1: '100% local processing: camera, GPS, and skyline data never leave your device',
      feat2: 'Manual heading offset and one-tap real-sun calibration to counter magnetic interference',
      feat3: 'Full Simulator Mode with drag-to-pan sky & demo urban skyline for desktop or sensor-less devices',
      disclaimerHead: 'Disclaimer (Read carefully): ',
      disclaimerBody: 'This app is for approximate reference only. Magnetic compasses suffer large errors near reinforced concrete or steel structures—always use manual heading calibration. Do not use for legal shadow regulations or official daylight calculations.',
      consentTitle: 'Terms & Privacy Consent',
      termsLink: 'Read Terms of Use',
      privacyLink: 'Read Privacy Policy',
      agreeLabel: 'I have read and agree to the Terms of Use, Privacy Policy, and Disclaimer.',
      startDiagBtn: 'Start Sensor Check',
      diagTitle: 'Sensor & Permission Check',
      checkHttps: 'HTTPS / Secure Context',
      checkOrientation: 'Orientation / Compass Sensor',
      checkCamera: 'Rear Camera',
      checkGps: 'GPS Location (Optional)',
      statusPending: 'Pending',
      statusChecking: 'Checking...',
      statusOk: 'OK',
      statusOptional: 'City Preset',
      statusFail: 'Unavailable',
      statusInitial: 'Agree to the terms, then run "Start Sensor Check" or enter Simulator Mode directly.',
      statusArReady: 'AR mode is ready. Tap "Proceed to AR View".',
      statusFallback: 'Some sensors are unavailable. You can still use all features in Simulator Mode.',
      proceedArBtn: 'Proceed to AR View',
      proceedSimBtn: 'Proceed in Sunpath Simulator Mode (No Camera/GPS Needed)'
    }
  };

  function checkHttpsContext(winObj) {
    var w = winObj || (typeof window !== 'undefined' ? window : null);
    if (!w) return { ok: false, detail: 'no-window' };
    var loc = w.location || {};
    var isLocalhost = loc.hostname === 'localhost' || loc.hostname === '127.0.0.1' || loc.hostname === '[::1]';
    var ok = Boolean(w.isSecureContext || loc.protocol === 'https:' || isLocalhost);
    return {
      ok: ok,
      detail: ok ? (loc.protocol || 'secure') : 'HTTPS required for sensors'
    };
  }

  /**
   * Detect iOS vs Android DeviceOrientation permission flow.
   */
  function detectOrientationCapability(winObj) {
    var w = winObj || (typeof window !== 'undefined' ? window : null);
    if (!w || typeof w.DeviceOrientationEvent === 'undefined') {
      return { supported: false, needsIosPermission: false, mode: 'unsupported' };
    }
    var needsIos = typeof w.DeviceOrientationEvent.requestPermission === 'function';
    return {
      supported: true,
      needsIosPermission: needsIos,
      mode: needsIos ? 'ios-permission' : 'standard'
    };
  }

  function requestOrientationPermission(winObj) {
    var cap = detectOrientationCapability(winObj);
    if (!cap.supported) {
      return Promise.resolve({ ok: false, source: 'unsupported', detail: 'DeviceOrientation unsupported' });
    }
    if (cap.needsIosPermission) {
      return winObj.DeviceOrientationEvent.requestPermission().then(function (state) {
        var granted = state === 'granted';
        return {
          ok: granted,
          source: 'ios-permission',
          detail: granted ? 'iOS permission granted' : 'iOS permission denied'
        };
      }).catch(function () {
        return { ok: false, source: 'ios-permission', detail: 'iOS permission error' };
      });
    }
    return Promise.resolve({ ok: true, source: 'standard', detail: 'Standard orientation API available' });
  }

  function probeCamera(navObj) {
    if (!navObj || !navObj.mediaDevices || typeof navObj.mediaDevices.getUserMedia !== 'function') {
      return Promise.resolve({ ok: false, detail: 'getUserMedia unsupported' });
    }
    return navObj.mediaDevices.getUserMedia({
      audio: false,
      video: { facingMode: { ideal: 'environment' } }
    }).then(function (stream) {
      if (stream && typeof stream.getTracks === 'function') {
        var tracks = stream.getTracks();
        for (var i = 0; i < tracks.length; i++) {
          if (tracks[i] && typeof tracks[i].stop === 'function') tracks[i].stop();
        }
      }
      return { ok: true, detail: 'Rear camera ready' };
    }).catch(function (err) {
      return { ok: false, detail: err && err.name ? err.name : 'Camera denied' };
    });
  }

  function probeGps(navObj, timeoutMs) {
    if (!navObj || !navObj.geolocation || typeof navObj.geolocation.getCurrentPosition !== 'function') {
      return Promise.resolve({ ok: false, fallbackCity: DEFAULT_FALLBACK_CITY, detail: 'Fallback: Tokyo preset' });
    }
    return new Promise(function (resolve) {
      navObj.geolocation.getCurrentPosition(
        function (pos) {
          resolve({
            ok: true,
            location: {
              cityId: 'gps',
              nameJa: '現在地 (GPS)',
              nameEn: 'Current Location (GPS)',
              lat: Number(pos.coords.latitude.toFixed(5)),
              lon: Number(pos.coords.longitude.toFixed(5)),
              tzOffsetMinutes: Math.round(pos.coords.longitude / 15) * 60
            },
            detail: pos.coords.latitude.toFixed(4) + ', ' + pos.coords.longitude.toFixed(4)
          });
        },
        function () {
          resolve({
            ok: false,
            fallbackCity: DEFAULT_FALLBACK_CITY,
            detail: 'GPS denied/unavailable (city preset ready)'
          });
        },
        { enableHighAccuracy: false, timeout: timeoutMs || 5000, maximumAge: 60000 }
      );
    });
  }

  function buildSensorProfile(results, forcedMode) {
    var r = results || {};
    var arCapable = Boolean(r.https && r.https.ok && r.camera && r.camera.ok && r.orientation && r.orientation.ok);
    var mode = forcedMode || (arCapable ? 'ar' : 'simulator');
    var loc = (r.gps && r.gps.ok && r.gps.location) ? r.gps.location : DEFAULT_FALLBACK_CITY;

    return {
      schemaVersion: 1,
      agreed: true,
      mode: mode,
      arCapable: arCapable,
      checkedAt: new Date().toISOString(),
      httpsOk: Boolean(r.https && r.https.ok),
      orientationOk: Boolean(r.orientation && r.orientation.ok),
      orientationSource: r.orientation ? r.orientation.source : 'unknown',
      cameraOk: Boolean(r.camera && r.camera.ok),
      gpsOk: Boolean(r.gps && r.gps.ok),
      location: loc
    };
  }

  function runSensorDiagnostics(env) {
    var winObj = (env && env.windowObj) || (typeof window !== 'undefined' ? window : null);
    var navObj = (env && env.navigatorObj) || (typeof navigator !== 'undefined' ? navigator : null);

    var httpsRes = checkHttpsContext(winObj);

    // Must trigger iOS DeviceOrientationEvent.requestPermission synchronously inside user gesture first
    return requestOrientationPermission(winObj).then(function (orientRes) {
      return Promise.all([
        probeCamera(navObj),
        probeGps(navObj, env && env.gpsTimeoutMs)
      ]).then(function (pair) {
        var results = {
          https: httpsRes,
          orientation: orientRes,
          camera: pair[0],
          gps: pair[1]
        };
        return {
          results: results,
          profile: buildSensorProfile(results)
        };
      });
    });
  }

  function saveProfile(profile, storageObj) {
    var store = storageObj || (typeof sessionStorage !== 'undefined' ? sessionStorage : null);
    if (!store) return false;
    try {
      store.setItem(PROFILE_KEY, JSON.stringify(profile));
      return true;
    } catch (e) {
      return false;
    }
  }

  function initDiagnosticsPage() {
    if (typeof document === 'undefined') return;

    var agreeCheck = document.getElementById('agreeCheck');
    var startDiagBtn = document.getElementById('startDiagBtn');
    var proceedArBtn = document.getElementById('proceedArBtn');
    var proceedSimBtn = document.getElementById('proceedSimBtn');
    var langToggle = document.getElementById('langToggle');
    var themeToggle = document.getElementById('themeToggle');
    var diagStatus = document.getElementById('diagStatus');

    if (!agreeCheck || !startDiagBtn) return;

    var currentLang = 'ja';
    var currentTheme = 'dark';
    var lastProfile = null;

    try {
      var savedLang = localStorage.getItem(LANG_KEY);
      if (savedLang === 'en' || savedLang === 'ja') currentLang = savedLang;
      var savedTheme = localStorage.getItem(THEME_KEY);
      if (savedTheme === 'light' || savedTheme === 'dark') currentTheme = savedTheme;
    } catch (e) {}

    function t(key) {
      return (I18N[currentLang] && I18N[currentLang][key]) || I18N.ja[key] || key;
    }

    function applyTheme() {
      if (currentTheme === 'light') {
        document.documentElement.setAttribute('data-theme', 'light');
        if (themeToggle) themeToggle.textContent = '🌙';
      } else {
        document.documentElement.removeAttribute('data-theme');
        if (themeToggle) themeToggle.textContent = '☀️';
      }
      try { localStorage.setItem(THEME_KEY, currentTheme); } catch (e) {}
    }

    function applyLang() {
      document.documentElement.lang = currentLang;
      if (langToggle) langToggle.textContent = currentLang === 'ja' ? 'EN' : '日本語';
      var nodes = document.querySelectorAll('[data-i18n]');
      for (var i = 0; i < nodes.length; i++) {
        var key = nodes[i].getAttribute('data-i18n');
        if (I18N[currentLang] && I18N[currentLang][key]) {
          nodes[i].textContent = I18N[currentLang][key];
        }
      }
      try { localStorage.setItem(LANG_KEY, currentLang); } catch (e) {}
    }

    function setBadge(id, state, detailText) {
      var badge = document.getElementById(id + 'Badge');
      var detail = document.getElementById(id + 'Detail');
      if (badge) {
        badge.className = 'badge ' + (
          state === 'ok' ? 'badge-ok' :
          state === 'warn' ? 'badge-warn' :
          state === 'fail' ? 'badge-fail' : ''
        );
        badge.textContent =
          state === 'ok' ? t('statusOk') :
          state === 'warn' ? t('statusOptional') :
          state === 'fail' ? t('statusFail') :
          state === 'checking' ? t('statusChecking') : t('statusPending');
      }
      if (detail && detailText !== undefined) {
        detail.textContent = detailText;
      }
    }

    function syncConsentButtons() {
      var agreed = agreeCheck.checked;
      startDiagBtn.disabled = !agreed;
      proceedSimBtn.disabled = !agreed;
      proceedArBtn.disabled = !(agreed && lastProfile && lastProfile.arCapable);
    }

    if (langToggle) {
      langToggle.addEventListener('click', function () {
        currentLang = currentLang === 'ja' ? 'en' : 'ja';
        applyLang();
      });
    }

    if (themeToggle) {
      themeToggle.addEventListener('click', function () {
        currentTheme = currentTheme === 'dark' ? 'light' : 'dark';
        applyTheme();
      });
    }

    agreeCheck.addEventListener('change', syncConsentButtons);

    startDiagBtn.addEventListener('click', function () {
      if (!agreeCheck.checked) return;
      setBadge('diagHttps', 'checking', '...');
      setBadge('diagOrientation', 'checking', '...');
      setBadge('diagCamera', 'checking', '...');
      setBadge('diagGps', 'checking', '...');

      runSensorDiagnostics({ windowObj: window, navigatorObj: navigator }).then(function (out) {
        var r = out.results;
        lastProfile = out.profile;
        saveProfile(lastProfile);

        setBadge('diagHttps', r.https.ok ? 'ok' : 'fail', r.https.detail);
        setBadge('diagOrientation', r.orientation.ok ? 'ok' : 'fail', r.orientation.detail);
        setBadge('diagCamera', r.camera.ok ? 'ok' : 'fail', r.camera.detail);
        setBadge('diagGps', r.gps.ok ? 'ok' : 'warn', r.gps.detail);

        if (diagStatus) {
          diagStatus.textContent = lastProfile.arCapable ? t('statusArReady') : t('statusFallback');
        }
        syncConsentButtons();
      });
    });

    proceedArBtn.addEventListener('click', function () {
      if (!agreeCheck.checked || !lastProfile || !lastProfile.arCapable) return;
      lastProfile.mode = 'ar';
      saveProfile(lastProfile);
      window.location.href = './app/index.html?mode=ar';
    });

    proceedSimBtn.addEventListener('click', function () {
      if (!agreeCheck.checked) return;
      var simProfile = lastProfile
        ? Object.assign({}, lastProfile, { mode: 'simulator' })
        : buildSensorProfile({ https: checkHttpsContext(window) }, 'simulator');
      saveProfile(simProfile);
      window.location.href = './app/index.html?mode=simulator';
    });

    applyTheme();
    applyLang();
    syncConsentButtons();
  }

  return {
    PROFILE_KEY: PROFILE_KEY,
    DEFAULT_FALLBACK_CITY: DEFAULT_FALLBACK_CITY,
    checkHttpsContext: checkHttpsContext,
    detectOrientationCapability: detectOrientationCapability,
    requestOrientationPermission: requestOrientationPermission,
    probeCamera: probeCamera,
    probeGps: probeGps,
    buildSensorProfile: buildSensorProfile,
    runSensorDiagnostics: runSensorDiagnostics,
    saveProfile: saveProfile,
    initDiagnosticsPage: initDiagnosticsPage
  };
});
