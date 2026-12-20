(function (root, factory) {
  'use strict';
  var limits = typeof module !== 'undefined' && module.exports ? require('./limits.js') : root.SunpathLimits;
  var wakeLock = typeof module !== 'undefined' && module.exports ? require('./wake-lock.js') : root.SunpathWakeLock;
  var solar = typeof module !== 'undefined' && module.exports ? require('./solar.js') : root.SunpathSolar;
  var analysis = typeof module !== 'undefined' && module.exports ? require('./analysis.js') : root.SunpathAnalysis;
  var sensor = typeof module !== 'undefined' && module.exports ? require('./sensor.js') : root.SunpathSensor;
  var exporter = typeof module !== 'undefined' && module.exports ? require('./export.js') : root.SunpathExport;
  var importer = typeof module !== 'undefined' && module.exports ? require('./import.js') : root.SunpathImport;

  var api = factory(limits, wakeLock, solar, analysis, sensor, exporter, importer);
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  } else {
    root.SunpathApp = api;
    if (typeof document !== 'undefined') {
      document.addEventListener('DOMContentLoaded', function () {
        api.initApp();
      });
    }
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (
  Limits,
  WakeLock,
  Solar,
  Analysis,
  Sensor,
  Exporter,
  Importer
) {
  'use strict';

  var I18N = {
    ja: {
      appTitle: '太陽軌道 ARビューア',
      helpBtn: '?',
      cityLabel: '都市プリセット / 位置',
      gpsBtn: 'GPS取得',
      latLabel: '緯度 (°)',
      lonLabel: '経度 (°)',
      dateLabel: '対象日',
      statusReady: '準備完了：画面をドラッグして空を見回すか、デモ建物シルエットを読み込んでみてください。',
      tabAr: 'ARビュー',
      tabAnalysis: 'サンパス図・日照分析',
      kpiCurrentSunLabel: '現在の太陽（高度 / 方位）',
      kpiTodayLabel: '対象日の推定日照',
      kpiWinterLabel: '冬至（12/22）推定日照',
      kpiSummerLabel: '夏至（6/21）推定日照',
      arDragHint: 'ドラッグで視線移動（シミュレータ）',
      arLiveHint: 'カメラAR稼働中',
      recordPointBtn: '＋ 照準位置を建物輪郭に記録',
      cameraStartBtn: 'カメラAR開始',
      cameraStopBtn: 'シミュレータ空へ切替',
      loadDemoBtn: 'デモ建物シルエット読込',
      calibrateSunBtn: '現在太陽に合わせる',
      clearSkylineBtn: '輪郭クリア',
      offsetLabel: '手動方位オフセット較正',
      resetBtn: '0に戻す',
      fovLabel: 'カメラ垂直画角 (FOV)',
      trackToday: '対象日 (実線)',
      trackSummer: '夏至 (破線)',
      trackEquinox: '春分/秋分 (一点鎖)',
      trackWinter: '冬至 (点線)',
      sunpathTitle: 'サンパス図（等距離天空投影）',
      polarSouthUp: '南上表示',
      polarNorthUp: '北上表示',
      manualSkylineAz: '手動編集：方位角',
      manualSkylineAlt: '障害物仰角',
      chartTitle: '月別 日照時間グラフ（理論 vs 実日照）',
      seasonalTableTitle: '代表日別 日照時間サマリー',
      colSeason: '区分',
      colTheoretical: '理論(h)',
      colActual: '実日照(h)',
      colObstruct: '遮蔽(%)',
      colIntervals: '日照時間帯',
      exportTitle: '保存・エクスポート / 復元',
      exportArPng: 'AR画像 PNG',
      exportSunpathPng: 'サンパス図 PNG',
      exportCsv: '日照データ CSV',
      exportJson: '復元用 JSON',
      exportZip: '一括 ZIP保存',
      shareReport: '共有 (Share)',
      importJsonLabel: '📂 保存済み JSON を読み込んで復元',
      termsLink: '利用規約',
      privacyLink: 'プライバシーポリシー',
      helpTitle: '簡易マニュアル・免責事項',
      customCity: 'カスタム / GPS',
      seasonToday: '対象日',
      seasonVernal: '春分 (3/20)',
      seasonSummer: '夏至 (6/21)',
      seasonAutumnal: '秋分 (9/23)',
      seasonWinter: '冬至 (12/22)',
      chartTheoretical: '理論可照時間 (h)',
      chartActual: '実日照時間 (h)',
      belowHorizon: '地平線下',
      aboveHorizon: '日照中',
      obstructed: '建物遮蔽中',
      msgDemoLoaded: 'デモ建物シルエット（都市部想定）を読み込みました。冬至と夏至の日照差を確認できます。',
      msgSkylineCleared: 'スカイライン輪郭をクリアしました（全周0°）。',
      msgPointRecorded: 'スカイライン記録: 方位 {az}° / 仰角 {alt}°',
      msgCalibratedSensor: '現在の太陽方位に合わせて方位オフセットを {offset}° に設定しました。',
      msgCalibratedSim: 'シミュレータ視線を現在の太陽方向へ合わせました。',
      msgGpsOk: 'GPS位置を取得しました（{lat}, {lon}）。',
      msgGpsFail: 'GPSを取得できませんでした。都市プリセットまたは手動入力をご利用ください。',
      msgCameraOk: '背面カメラARと方位センサーを開始しました。',
      msgCameraFail: 'カメラを利用できませんでした。シミュレータモードで動作します。',
      msgImportOk: 'JSONデータから位置とスカイラインを復元しました。',
      msgImportFail: 'JSONの読み込みに失敗しました: ',
      msgExportOk: 'ファイルを書き出しました。',
      msgShareUnsupported: 'このブラウザはWeb Share API非対応のためZIPまたはPNG保存をご利用ください。'
    },
    en: {
      appTitle: 'Sunpath AR Viewer',
      helpBtn: '?',
      cityLabel: 'City Preset / Location',
      gpsBtn: 'Get GPS',
      latLabel: 'Latitude (°)',
      lonLabel: 'Longitude (°)',
      dateLabel: 'Target Date',
      statusReady: 'Ready: Drag the sky canvas to look around, load the demo skyline, or start Camera AR.',
      tabAr: 'AR View',
      tabAnalysis: 'Sunpath & Daylight',
      kpiCurrentSunLabel: 'Current Sun (Alt / Az)',
      kpiTodayLabel: 'Target Date Daylight',
      kpiWinterLabel: 'Winter Solstice (12/22)',
      kpiSummerLabel: 'Summer Solstice (6/21)',
      arDragHint: 'Drag to pan sky (Simulator)',
      arLiveHint: 'Live Camera AR Active',
      recordPointBtn: '+ Record Skyline at Reticle',
      cameraStartBtn: 'Start Camera AR',
      cameraStopBtn: 'Switch to Simulator Sky',
      loadDemoBtn: 'Load Demo Urban Skyline',
      calibrateSunBtn: 'Align to Current Sun',
      clearSkylineBtn: 'Clear Skyline',
      offsetLabel: 'Manual Compass Offset',
      resetBtn: 'Reset 0',
      fovLabel: 'Camera Vertical FOV',
      trackToday: 'Target Date (Solid)',
      trackSummer: 'Summer (Dashed)',
      trackEquinox: 'Equinox (Dash-Dot)',
      trackWinter: 'Winter (Dotted)',
      sunpathTitle: 'Polar Sunpath Diagram',
      polarSouthUp: 'South-Up',
      polarNorthUp: 'North-Up',
      manualSkylineAz: 'Manual Edit: Azimuth',
      manualSkylineAlt: 'Obstruction Altitude',
      chartTitle: 'Monthly Daylight Hours (Theoretical vs Actual)',
      seasonalTableTitle: 'Seasonal Daylight Summary',
      colSeason: 'Season',
      colTheoretical: 'Theory(h)',
      colActual: 'Actual(h)',
      colObstruct: 'Blocked(%)',
      colIntervals: 'Sunny Intervals',
      exportTitle: 'Export / Restore',
      exportArPng: 'AR View PNG',
      exportSunpathPng: 'Sunpath PNG',
      exportCsv: 'Daylight CSV',
      exportJson: 'Backup JSON',
      exportZip: 'Bundle ZIP',
      shareReport: 'Share',
      importJsonLabel: '📂 Restore from Saved JSON File',
      termsLink: 'Terms of Use',
      privacyLink: 'Privacy Policy',
      helpTitle: 'Quick Manual & Disclaimer',
      customCity: 'Custom / GPS',
      seasonToday: 'Target Date',
      seasonVernal: 'Vernal Eq. (3/20)',
      seasonSummer: 'Summer Sol. (6/21)',
      seasonAutumnal: 'Autumnal Eq. (9/23)',
      seasonWinter: 'Winter Sol. (12/22)',
      chartTheoretical: 'Theoretical Daylight (h)',
      chartActual: 'Actual Daylight (h)',
      belowHorizon: 'Below horizon',
      aboveHorizon: 'Direct sun',
      obstructed: 'Obstructed',
      msgDemoLoaded: 'Loaded demo urban skyline. Check the daylight difference between winter and summer solstices.',
      msgSkylineCleared: 'Cleared skyline silhouette (0° all around).',
      msgPointRecorded: 'Recorded skyline: Az {az}° / Alt {alt}°',
      msgCalibratedSensor: 'Calibrated heading offset to {offset}° using current sun azimuth.',
      msgCalibratedSim: 'Aligned simulator view to current sun position.',
      msgGpsOk: 'GPS location updated ({lat}, {lon}).',
      msgGpsFail: 'GPS unavailable. Using city preset or manual coordinates.',
      msgCameraOk: 'Started rear camera AR and orientation sensors.',
      msgCameraFail: 'Camera unavailable. Running in Simulator Sky mode.',
      msgImportOk: 'Restored location and skyline from JSON file.',
      msgImportFail: 'Failed to import JSON: ',
      msgExportOk: 'Export complete.',
      msgShareUnsupported: 'Web Share API is not supported on this browser. Please use ZIP or PNG download.'
    }
  };

  function getHelpContentHtml(lang) {
    if (lang === 'en') {
      return (
        '<h3>1. Quick Start</h3>' +
        '<ol>' +
        '<li><strong>Set Location &amp; Date:</strong> Choose a Japanese city preset, enter latitude/longitude manually, or tap <em>Get GPS</em>. All calculations run 100% offline.</li>' +
        '<li><strong>AR View / Simulator Sky:</strong> On mobile, tap <em>Start Camera AR</em> to overlay seasonal solar tracks (Target Date, Summer, Equinox, Winter) on live camera video. On desktop or indoors, drag the sky canvas to look around.</li>' +
        '<li><strong>Calibrate Compass:</strong> Reinforced concrete and steel distort magnetometers. Use the <em>Manual Compass Offset</em> slider or aim at the real sun and tap <em>Align to Current Sun</em>.</li>' +
        '<li><strong>Record Building Skyline:</strong> Aim the center reticle along surrounding roofs/trees and tap (or press &amp; hold) <em>+ Record Skyline at Reticle</em>, or tap <em>Load Demo Urban Skyline</em> to preview.</li>' +
        '<li><strong>Analyze &amp; Export:</strong> Open the <em>Sunpath &amp; Daylight</em> tab to view the South-Up / North-Up polar diagram, 12-month Chart.js bar chart, and export PNG / CSV / JSON / ZIP.</li>' +
        '</ol>' +
        '<h3>2. Track Legend (Color &amp; Line Style)</h3>' +
        '<ul>' +
        '<li><strong>Yellow Solid:</strong> Target Date</li>' +
        '<li><strong>Red Dashed:</strong> Summer Solstice (Jun 21)</li>' +
        '<li><strong>Green Dash-Dot:</strong> Vernal / Autumnal Equinox (Mar 20 / Sep 23)</li>' +
        '<li><strong>Cyan Dotted:</strong> Winter Solstice (Dec 22)</li>' +
        '</ul>' +
        '<div class="warn-callout"><strong>Limitations &amp; Disclaimer:</strong> Reference tool only. Compass sensors can drift significantly near concrete/steel. Atmospheric refraction, weather, and legal shadow regulations are excluded. Do not use for official architectural permits or building-code compliance. Never stare directly at the sun.</div>'
      );
    }
    return (
      '<h3>1. かんたん操作手順</h3>' +
      '<ol>' +
      '<li><strong>位置と対象日を設定：</strong>主要都市プリセット、緯度・経度の手動入力、または「GPS取得」で場所を設定します（完全オフライン計算）。</li>' +
      '<li><strong>ARビュー／シミュレータ空：</strong>スマホでは「カメラAR開始」で実映像に太陽軌道を重ねられます。PCや屋内ではキャンバスをドラッグして360°空を見回せます。</li>' +
      '<li><strong>方位オフセット較正：</strong>RC造・鉄骨付近ではコンパスが狂いやすいため、「手動方位オフセット較正」スライダー、または太陽に向けて「現在太陽に合わせる」で補正してください。</li>' +
      '<li><strong>建物輪郭（スカイライン）の記録：</strong>中央の照準を周辺建物の屋根に合わせて「＋ 照準位置を建物輪郭に記録」をタップ（または長押し連続記録）します。すぐ試す場合は「デモ建物シルエット読込」を押してください。</li>' +
      '<li><strong>日照分析・保存：</strong>「サンパス図・日照分析」タブで南上／北上サンパス図や月別日照時間グラフを確認し、PNG / CSV / JSON / ZIP で保存・復元できます。</li>' +
      '</ol>' +
      '<h3>2. 太陽軌道の見分け方（色＋線種）</h3>' +
      '<ul>' +
      '<li><strong>黄・実線：</strong>対象日（本日など）</li>' +
      '<li><strong>赤・破線：</strong>夏至（6/21）</li>' +
      '<li><strong>緑・一点鎖線：</strong>春分／秋分（3/20・9/23）</li>' +
      '<li><strong>水色・点線：</strong>冬至（12/22）</li>' +
      '</ul>' +
      '<div class="warn-callout"><strong>免責事項・制約：</strong>本アプリは簡易的な日照確認・参考用途です。鉄筋コンクリート・鉄骨付近では磁気コンパスに大きな誤差が生じます。法的日影規制や正確な採光計算には専門CAD・日影計算ソフトを使用してください。また、太陽を肉眼で直接見つめないでください。</div>'
    );
  }

  function formatAzimuthCardinal(azDeg, lang) {
    var dirsJa = ['北', '北東', '東', '南東', '南', '南西', '西', '北西'];
    var dirsEn = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
    var idx = Math.round(Analysis.normalizeAzimuth(azDeg) / 45) % 8;
    return lang === 'en' ? dirsEn[idx] : dirsJa[idx];
  }

  /**
   * Lifecycle manager controlling camera, orientation sensor, and Wake Lock across
   * tab switches, visibilitychange, and pagehide. Exported for Node unit testing.
   */
  function createLifecycleController(deps) {
    var sensorCtrl = deps.sensor;
    var wakeLockMgr = deps.wakeLock;
    var onArStateChange = typeof deps.onArStateChange === 'function' ? deps.onArStateChange : function () {};

    var state = {
      activeTab: 'ar',
      mode: deps.initialMode === 'ar' ? 'ar' : 'simulator',
      arRunning: false,
      visible: true
    };

    function suspendSensors() {
      if (sensorCtrl) {
        if (typeof sensorCtrl.stopCamera === 'function') sensorCtrl.stopCamera();
        if (typeof sensorCtrl.stopOrientation === 'function') sensorCtrl.stopOrientation();
      }
      if (wakeLockMgr && typeof wakeLockMgr.release === 'function') {
        wakeLockMgr.release();
      }
      state.arRunning = false;
      onArStateChange({ arRunning: false, mode: state.mode, activeTab: state.activeTab });
    }

    function activateAr(videoEl, onOrientationSample) {
      state.mode = 'ar';
      if (state.activeTab !== 'ar' || !state.visible) {
        return Promise.resolve({ ok: false, reason: 'inactive-context' });
      }
      if (!sensorCtrl) {
        return Promise.resolve({ ok: false, reason: 'no-sensor' });
      }
      return sensorCtrl.startCamera(videoEl).then(function (camRes) {
        if (!camRes || !camRes.ok) {
          state.mode = 'simulator';
          state.arRunning = false;
          onArStateChange({ arRunning: false, mode: 'simulator', activeTab: state.activeTab });
          return camRes || { ok: false, reason: 'camera-failed' };
        }
        sensorCtrl.startOrientation(onOrientationSample);
        if (wakeLockMgr && typeof wakeLockMgr.acquire === 'function') {
          wakeLockMgr.acquire();
        }
        state.arRunning = true;
        onArStateChange({ arRunning: true, mode: 'ar', activeTab: state.activeTab });
        return { ok: true };
      });
    }

    function switchToSimulator() {
      state.mode = 'simulator';
      suspendSensors();
    }

    function handleTabChange(nextTab) {
      state.activeTab = nextTab === 'analysis' ? 'analysis' : 'ar';
      if (state.activeTab !== 'ar') {
        suspendSensors();
      }
      return state.activeTab;
    }

    function handleVisibilityChange(visibilityState) {
      state.visible = visibilityState === 'visible';
      if (!state.visible) {
        suspendSensors();
      }
      return state.visible;
    }

    function handlePageHide() {
      state.visible = false;
      suspendSensors();
    }

    return {
      getState: function () { return Object.assign({}, state); },
      activateAr: activateAr,
      switchToSimulator: switchToSimulator,
      suspendSensors: suspendSensors,
      handleTabChange: handleTabChange,
      handleVisibilityChange: handleVisibilityChange,
      handlePageHide: handlePageHide
    };
  }

  function initApp() {
    if (typeof document === 'undefined') return;

    var mainContent = document.getElementById('mainContent');
    var arCanvas = document.getElementById('arCanvas');
    var sunpathCanvas = document.getElementById('sunpathCanvas');
    var cameraVideo = document.getElementById('cameraVideo');
    if (!arCanvas || !sunpathCanvas) return;

    var arCtx = arCanvas.getContext('2d');
    var spCtx = sunpathCanvas.getContext('2d');

    // UI Elements
    var modeBadge = document.getElementById('modeBadge');
    var arHintBadge = document.getElementById('arHintBadge');
    var statusBar = document.getElementById('statusBar');
    var langToggle = document.getElementById('langToggle');
    var themeToggle = document.getElementById('themeToggle');
    var helpBtn = document.getElementById('helpBtn');
    var helpModal = document.getElementById('helpModal');
    var helpModalBody = document.getElementById('helpModalBody');
    var closeHelpBtn = document.getElementById('closeHelpBtn');

    var citySelect = document.getElementById('citySelect');
    var gpsBtn = document.getElementById('gpsBtn');
    var latInput = document.getElementById('latInput');
    var lonInput = document.getElementById('lonInput');
    var dateInput = document.getElementById('dateInput');

    var tabAr = document.getElementById('tabAr');
    var tabAnalysis = document.getElementById('tabAnalysis');
    var panelAr = document.getElementById('panelAr');
    var panelAnalysis = document.getElementById('panelAnalysis');

    var kpiCurrentSun = document.getElementById('kpiCurrentSun');
    var kpiCurrentSunSub = document.getElementById('kpiCurrentSunSub');
    var kpiTodayHours = document.getElementById('kpiTodayHours');
    var kpiTodaySub = document.getElementById('kpiTodaySub');
    var kpiWinterHours = document.getElementById('kpiWinterHours');
    var kpiWinterSub = document.getElementById('kpiWinterSub');
    var kpiSummerHours = document.getElementById('kpiSummerHours');
    var kpiSummerSub = document.getElementById('kpiSummerSub');

    var recordPointBtn = document.getElementById('recordPointBtn');
    var toggleCameraBtn = document.getElementById('toggleCameraBtn');
    var loadDemoBtn = document.getElementById('loadDemoBtn');
    var calibrateSunBtn = document.getElementById('calibrateSunBtn');
    var clearSkylineBtn = document.getElementById('clearSkylineBtn');
    var headingOffsetSlider = document.getElementById('headingOffsetSlider');
    var headingOffsetOut = document.getElementById('headingOffsetOut');
    var resetOffsetBtn = document.getElementById('resetOffsetBtn');
    var fovSlider = document.getElementById('fovSlider');
    var fovOut = document.getElementById('fovOut');

    var showTodayTrack = document.getElementById('showTodayTrack');
    var showSummerTrack = document.getElementById('showSummerTrack');
    var showEquinoxTrack = document.getElementById('showEquinoxTrack');
    var showWinterTrack = document.getElementById('showWinterTrack');

    var polarOrientationBtn = document.getElementById('polarOrientationBtn');
    var loadDemoAnalysisBtn = document.getElementById('loadDemoAnalysisBtn');
    var clearSkylineAnalysisBtn = document.getElementById('clearSkylineAnalysisBtn');
    var manualAzSlider = document.getElementById('manualAzSlider');
    var manualAzOut = document.getElementById('manualAzOut');
    var manualAltSlider = document.getElementById('manualAltSlider');
    var manualAltOut = document.getElementById('manualAltOut');
    var seasonalTableBody = document.getElementById('seasonalTableBody');
    var sunshineChartEl = document.getElementById('sunshineChart');

    var exportArPngBtn = document.getElementById('exportArPngBtn');
    var exportSunpathPngBtn = document.getElementById('exportSunpathPngBtn');
    var exportCsvBtn = document.getElementById('exportCsvBtn');
    var exportJsonBtn = document.getElementById('exportJsonBtn');
    var exportZipBtn = document.getElementById('exportZipBtn');
    var shareReportBtn = document.getElementById('shareReportBtn');
    var importJsonInput = document.getElementById('importJsonInput');

    // Load initial profile & preferences
    var profile = null;
    try {
      var rawProf = sessionStorage.getItem(Limits.PROFILE_STORAGE_KEY);
      if (rawProf) profile = JSON.parse(rawProf);
    } catch (e) {}

    var urlMode = null;
    try {
      var params = new URLSearchParams(window.location.search);
      urlMode = params.get('mode');
    } catch (e) {}

    var initialCity = Limits.CITY_PRESETS[0];
    var initLoc = (profile && profile.location) ? profile.location : {
      cityId: initialCity.id,
      name: initialCity.nameJa,
      lat: initialCity.lat,
      lon: initialCity.lon,
      tzOffsetMinutes: initialCity.tzOffsetMinutes
    };

    var todayIso = new Date().toISOString().slice(0, 10);

    var state = {
      lang: 'ja',
      theme: 'dark',
      activeTab: 'ar',
      mode: urlMode === 'ar' ? 'ar' : (profile && profile.mode === 'ar' ? 'ar' : 'simulator'),
      location: {
        cityId: initLoc.cityId || 'tokyo',
        name: initLoc.name || initLoc.nameJa || '東京',
        lat: Number(initLoc.lat) || 35.6812,
        lon: Number(initLoc.lon) || 139.7671,
        tzOffsetMinutes: Number.isFinite(initLoc.tzOffsetMinutes) ? initLoc.tzOffsetMinutes : 540
      },
      targetDate: todayIso,
      camera: {
        azimuthDeg: 180,
        rawHeadingDeg: 180,
        pitchDeg: 28,
        rollDeg: 0,
        fovVDeg: Limits.DEFAULT_FOV_V_DEG
      },
      headingOffsetDeg: 0,
      polarOrientation: 'south',
      skyline: Analysis.createEmptySkyline(Limits.SKYLINE_BIN_COUNT),
      tracks: { today: true, summer: true, equinox: true, winter: true },
      dailyPaths: null,
      seasonal: null,
      monthly: null,
      chart: null
    };

    try {
      var savedLang = localStorage.getItem(Limits.LANG_STORAGE_KEY);
      if (savedLang === 'en' || savedLang === 'ja') state.lang = savedLang;
      var savedTheme = localStorage.getItem(Limits.THEME_STORAGE_KEY);
      if (savedTheme === 'light' || savedTheme === 'dark') state.theme = savedTheme;
    } catch (e) {}

    function t(key) {
      return (I18N[state.lang] && I18N[state.lang][key]) || I18N.ja[key] || key;
    }

    function setStatus(msg) {
      if (statusBar) statusBar.textContent = msg;
    }

    var sensorCtrl = Sensor.createSensorController({ windowObj: window, navigatorObj: navigator });
    var wakeLockMgr = WakeLock.createWakeLockManager({ navigatorObj: navigator, documentObj: document });

    var lifecycle = createLifecycleController({
      sensor: sensorCtrl,
      wakeLock: wakeLockMgr,
      initialMode: state.mode,
      onArStateChange: function (info) {
        state.mode = info.mode;
        if (cameraVideo) {
          cameraVideo.classList.toggle('active', Boolean(info.arRunning));
        }
        updateModeIndicators();
      }
    });

    function updateModeIndicators() {
      var isLive = lifecycle.getState().arRunning;
      if (modeBadge) {
        modeBadge.textContent = isLive ? 'LIVE AR' : 'SIMULATOR';
      }
      if (arHintBadge) {
        arHintBadge.textContent = isLive ? t('arLiveHint') : t('arDragHint');
      }
      if (toggleCameraBtn) {
        toggleCameraBtn.textContent = isLive ? t('cameraStopBtn') : t('cameraStartBtn');
      }
    }

    function populateCitySelect() {
      if (!citySelect) return;
      citySelect.innerHTML = '';
      for (var i = 0; i < Limits.CITY_PRESETS.length; i++) {
        var c = Limits.CITY_PRESETS[i];
        var opt = document.createElement('option');
        opt.value = c.id;
        opt.textContent = state.lang === 'en' ? c.nameEn : c.nameJa;
        citySelect.appendChild(opt);
      }
      var customOpt = document.createElement('option');
      customOpt.value = 'custom';
      customOpt.textContent = t('customCity');
      citySelect.appendChild(customOpt);

      var hasPreset = Limits.CITY_PRESETS.some(function (c) { return c.id === state.location.cityId; });
      citySelect.value = hasPreset ? state.location.cityId : 'custom';
    }

    function applyTheme() {
      if (state.theme === 'light') {
        document.documentElement.setAttribute('data-theme', 'light');
        if (themeToggle) themeToggle.textContent = '🌙';
      } else {
        document.documentElement.removeAttribute('data-theme');
        if (themeToggle) themeToggle.textContent = '☀️';
      }
      try { localStorage.setItem(Limits.THEME_STORAGE_KEY, state.theme); } catch (e) {}
      renderSunpathDiagram();
      renderSunshineChart();
    }

    function applyLang() {
      document.documentElement.lang = state.lang;
      if (langToggle) langToggle.textContent = state.lang === 'ja' ? 'EN' : '日本語';
      var nodes = document.querySelectorAll('[data-i18n]');
      for (var i = 0; i < nodes.length; i++) {
        var key = nodes[i].getAttribute('data-i18n');
        if (I18N[state.lang] && I18N[state.lang][key]) {
          nodes[i].textContent = I18N[state.lang][key];
        }
      }
      populateCitySelect();
      updateModeIndicators();
      if (polarOrientationBtn) {
        polarOrientationBtn.textContent = state.polarOrientation === 'south' ? t('polarSouthUp') : t('polarNorthUp');
      }
      if (helpModalBody) {
        helpModalBody.innerHTML = getHelpContentHtml(state.lang);
      }
      try { localStorage.setItem(Limits.LANG_STORAGE_KEY, state.lang); } catch (e) {}
      updateKpisAndTable();
      renderSunpathDiagram();
      renderSunshineChart();
    }

    function recomputeSolarAndSunshine() {
      var lat = state.location.lat;
      var lon = state.location.lon;
      var tz = state.location.tzOffsetMinutes;
      var year = Number(String(state.targetDate).slice(0, 4)) || new Date().getFullYear();

      state.dailyPaths = {
        today: Solar.getDailySunPath(lat, lon, state.targetDate, { stepMinutes: 10, tzOffsetMinutes: tz }),
        summer: Solar.getDailySunPath(lat, lon, { year: year, month: 6, day: 21 }, { stepMinutes: 10, tzOffsetMinutes: tz }),
        equinox: Solar.getDailySunPath(lat, lon, { year: year, month: 3, day: 20 }, { stepMinutes: 10, tzOffsetMinutes: tz }),
        winter: Solar.getDailySunPath(lat, lon, { year: year, month: 12, day: 22 }, { stepMinutes: 10, tzOffsetMinutes: tz })
      };

      state.seasonal = Analysis.calculateSeasonalSunshine(lat, lon, state.targetDate, state.skyline, {
        stepMinutes: 5,
        tzOffsetMinutes: tz
      });

      state.monthly = Analysis.calculateMonthlySunshine(lat, lon, year, state.skyline, {
        stepMinutes: 10,
        tzOffsetMinutes: tz
      });

      updateKpisAndTable();
      renderSunpathDiagram();
      renderSunshineChart();
    }

    function updateKpisAndTable() {
      var now = new Date();
      var curSun = Solar.getSolarPosition(state.location.lat, state.location.lon, now);

      if (kpiCurrentSun) {
        kpiCurrentSun.textContent = curSun.altitudeDeg.toFixed(1) + '° / ' + curSun.azimuthDeg.toFixed(0) + '°';
      }
      if (kpiCurrentSunSub) {
        var dir = formatAzimuthCardinal(curSun.azimuthDeg, state.lang);
        var stateTxt = curSun.altitudeDeg <= 0
          ? t('belowHorizon')
          : (Analysis.isSunObstructed(state.skyline, curSun.azimuthDeg, curSun.altitudeDeg) ? t('obstructed') : t('aboveHorizon'));
        kpiCurrentSunSub.textContent = dir + ' · ' + stateTxt;
      }

      if (state.seasonal) {
        var s = state.seasonal;
        if (kpiTodayHours) kpiTodayHours.textContent = s.today.actualHours.toFixed(1) + ' h';
        if (kpiTodaySub) kpiTodaySub.textContent = s.today.theoreticalHours.toFixed(1) + 'h (-' + s.today.obstructionRatePct.toFixed(0) + '%)';

        if (kpiWinterHours) kpiWinterHours.textContent = s.winterSolstice.actualHours.toFixed(1) + ' h';
        if (kpiWinterSub) kpiWinterSub.textContent = s.winterSolstice.theoreticalHours.toFixed(1) + 'h (-' + s.winterSolstice.obstructionRatePct.toFixed(0) + '%)';

        if (kpiSummerHours) kpiSummerHours.textContent = s.summerSolstice.actualHours.toFixed(1) + ' h';
        if (kpiSummerSub) kpiSummerSub.textContent = s.summerSolstice.theoreticalHours.toFixed(1) + 'h (-' + s.summerSolstice.obstructionRatePct.toFixed(0) + '%)';

        if (seasonalTableBody) {
          var rows = [
            { label: t('seasonToday'), data: s.today },
            { label: t('seasonVernal'), data: s.vernalEquinox },
            { label: t('seasonSummer'), data: s.summerSolstice },
            { label: t('seasonAutumnal'), data: s.autumnalEquinox },
            { label: t('seasonWinter'), data: s.winterSolstice }
          ];
          seasonalTableBody.innerHTML = '';
          for (var i = 0; i < rows.length; i++) {
            var d = rows[i].data;
            var ivText = (d.intervals && d.intervals.length)
              ? d.intervals.map(function (iv) { return iv.start + '–' + iv.end; }).join(', ')
              : '--';
            var tr = document.createElement('tr');
            tr.innerHTML =
              '<td>' + rows[i].label + '</td>' +
              '<td>' + d.theoreticalHours.toFixed(1) + '</td>' +
              '<td><strong>' + d.actualHours.toFixed(1) + '</strong></td>' +
              '<td>' + d.obstructionRatePct.toFixed(0) + '%</td>' +
              '<td>' + ivText + '</td>';
            seasonalTableBody.appendChild(tr);
          }
        }
      }
    }

    // ---- AR View Rendering ----
    function drawSunTrackOnAr(ctx, pathObj, color, dash, width, height) {
      if (!pathObj || !pathObj.points) return;
      ctx.save();
      ctx.strokeStyle = color;
      ctx.lineWidth = 2.6;
      ctx.setLineDash(dash);

      var drawing = false;
      ctx.beginPath();
      for (var i = 0; i < pathObj.points.length; i++) {
        var pt = pathObj.points[i];
        if (pt.altitudeDeg < -2) {
          drawing = false;
          continue;
        }
        var proj = Analysis.projectSkyPointToScreen(pt, state.camera, { width: width, height: height });
        if (!proj.visible) {
          drawing = false;
          continue;
        }
        if (!drawing) {
          ctx.moveTo(proj.x, proj.y);
          drawing = true;
        } else {
          ctx.lineTo(proj.x, proj.y);
        }
      }
      ctx.stroke();
      ctx.setLineDash([]);

      // Hourly dots and labels
      ctx.fillStyle = color;
      ctx.font = 'bold 11px sans-serif';
      ctx.textAlign = 'center';
      for (var h = 0; h < pathObj.hourlyPoints.length; h++) {
        var hp = pathObj.hourlyPoints[h];
        if (hp.altitudeDeg <= 0) continue;
        var hpProj = Analysis.projectSkyPointToScreen(hp, state.camera, { width: width, height: height });
        if (!hpProj.visible || !hpProj.inViewport) continue;
        ctx.beginPath();
        ctx.arc(hpProj.x, hpProj.y, 3.2, 0, Math.PI * 2);
        ctx.fill();
        if (hp.hour % 2 === 0) {
          ctx.fillStyle = 'rgba(8, 16, 24, 0.72)';
          ctx.fillRect(hpProj.x - 13, hpProj.y - 18, 26, 13);
          ctx.fillStyle = color;
          ctx.fillText(String(hp.hour) + 'h', hpProj.x, hpProj.y - 8);
        }
      }
      ctx.restore();
    }

    function renderArFrame() {
      var w = arCanvas.width;
      var h = arCanvas.height;
      var ctx = arCtx;

      ctx.clearRect(0, 0, w, h);

      var liveVideoReady = lifecycle.getState().arRunning && cameraVideo && cameraVideo.readyState >= 2;
      if (liveVideoReady) {
        // Draw live camera frame (aspect-fill) so snapshots include video
        var vw = cameraVideo.videoWidth || w;
        var vh = cameraVideo.videoHeight || h;
        var scale = Math.max(w / vw, h / vh);
        var dw = vw * scale;
        var dh = vh * scale;
        ctx.drawImage(cameraVideo, (w - dw) / 2, (h - dh) / 2, dw, dh);
      } else {
        // Crisp simulated sky dome background
        var skyGrad = ctx.createLinearGradient(0, 0, 0, h);
        skyGrad.addColorStop(0, '#0a1f36');
        skyGrad.addColorStop(0.55, '#19466e');
        skyGrad.addColorStop(0.85, '#3b6d8c');
        skyGrad.addColorStop(1, '#1d2d3a');
        ctx.fillStyle = skyGrad;
        ctx.fillRect(0, 0, w, h);
      }

      // Draw elevation grid lines (0, 15, 30, 45, 60, 75 deg)
      ctx.save();
      var altLevels = [0, 15, 30, 45, 60, 75];
      for (var ai = 0; ai < altLevels.length; ai++) {
        var alt = altLevels[ai];
        ctx.beginPath();
        var started = false;
        for (var az = 0; az <= 360; az += 5) {
          var p = Analysis.projectSkyPointToScreen({ azimuthDeg: az, altitudeDeg: alt }, state.camera, { width: w, height: h });
          if (!p.visible) {
            started = false;
            continue;
          }
          if (!started) {
            ctx.moveTo(p.x, p.y);
            started = true;
          } else {
            ctx.lineTo(p.x, p.y);
          }
        }
        ctx.strokeStyle = alt === 0 ? 'rgba(255, 255, 255, 0.65)' : 'rgba(255, 255, 255, 0.16)';
        ctx.lineWidth = alt === 0 ? 1.8 : 1;
        ctx.stroke();
      }

      // Cardinal horizon labels
      var cardinals = [
        { az: 0, ja: 'N 北', en: 'N' },
        { az: 45, ja: 'NE', en: 'NE' },
        { az: 90, ja: 'E 東', en: 'E' },
        { az: 135, ja: 'SE', en: 'SE' },
        { az: 180, ja: 'S 南', en: 'S' },
        { az: 225, ja: 'SW', en: 'SW' },
        { az: 270, ja: 'W 西', en: 'W' },
        { az: 315, ja: 'NW', en: 'NW' }
      ];
      ctx.font = 'bold 12px sans-serif';
      ctx.textAlign = 'center';
      for (var ci = 0; ci < cardinals.length; ci++) {
        var cp = Analysis.projectSkyPointToScreen({ azimuthDeg: cardinals[ci].az, altitudeDeg: 1.5 }, state.camera, { width: w, height: h });
        if (cp.visible && cp.inViewport) {
          var lbl = state.lang === 'en' ? cardinals[ci].en : cardinals[ci].ja;
          ctx.fillStyle = 'rgba(8, 16, 24, 0.72)';
          ctx.fillRect(cp.x - 22, cp.y - 12, 44, 16);
          ctx.fillStyle = cardinals[ci].az === 180 ? '#ffd166' : '#e8f0f6';
          ctx.fillText(lbl, cp.x, cp.y);
        }
      }
      ctx.restore();

      // Draw Skyline Silhouette Overlay
      ctx.save();
      var nBins = state.skyline.length;
      var step = 360 / nBins;
      for (var b = 0; b < nBins; b++) {
        var az0 = b * step;
        var az1 = (b + 1) * step;
        var alt0 = state.skyline[b];
        var alt1 = state.skyline[(b + 1) % nBins];
        if (alt0 <= 0.1 && alt1 <= 0.1) continue;

        var top0 = Analysis.projectSkyPointToScreen({ azimuthDeg: az0, altitudeDeg: alt0 }, state.camera, { width: w, height: h });
        var top1 = Analysis.projectSkyPointToScreen({ azimuthDeg: az1, altitudeDeg: alt1 }, state.camera, { width: w, height: h });
        var bot0 = Analysis.projectSkyPointToScreen({ azimuthDeg: az0, altitudeDeg: -10 }, state.camera, { width: w, height: h });
        var bot1 = Analysis.projectSkyPointToScreen({ azimuthDeg: az1, altitudeDeg: -10 }, state.camera, { width: w, height: h });

        if (top0.visible && top1.visible && bot0.visible && bot1.visible) {
          ctx.fillStyle = 'rgba(15, 25, 35, 0.56)';
          ctx.beginPath();
          ctx.moveTo(top0.x, top0.y);
          ctx.lineTo(top1.x, top1.y);
          ctx.lineTo(bot1.x, bot1.y);
          ctx.lineTo(bot0.x, bot0.y);
          ctx.closePath();
          ctx.fill();

          ctx.strokeStyle = 'rgba(0, 180, 216, 0.9)';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(top0.x, top0.y);
          ctx.lineTo(top1.x, top1.y);
          ctx.stroke();
        }
      }
      ctx.restore();

      // Draw Solar Tracks
      if (state.dailyPaths) {
        if (state.tracks.winter) drawSunTrackOnAr(ctx, state.dailyPaths.winter, '#00b4d8', [3, 4], w, h);
        if (state.tracks.equinox) drawSunTrackOnAr(ctx, state.dailyPaths.equinox, '#06d6a0', [8, 4, 2, 4], w, h);
        if (state.tracks.summer) drawSunTrackOnAr(ctx, state.dailyPaths.summer, '#ef476f', [8, 5], w, h);
        if (state.tracks.today) drawSunTrackOnAr(ctx, state.dailyPaths.today, '#ffd166', [], w, h);
      }

      // Draw Current Sun Position
      var curSun = Solar.getSolarPosition(state.location.lat, state.location.lon, new Date());
      if (curSun.altitudeDeg > -5) {
        var sunProj = Analysis.projectSkyPointToScreen(curSun, state.camera, { width: w, height: h });
        if (sunProj.visible && sunProj.inViewport) {
          ctx.save();
          var glow = ctx.createRadialGradient(sunProj.x, sunProj.y, 4, sunProj.x, sunProj.y, 24);
          glow.addColorStop(0, 'rgba(255, 220, 100, 1)');
          glow.addColorStop(0.45, 'rgba(255, 190, 60, 0.55)');
          glow.addColorStop(1, 'rgba(255, 190, 60, 0)');
          ctx.fillStyle = glow;
          ctx.beginPath();
          ctx.arc(sunProj.x, sunProj.y, 24, 0, Math.PI * 2);
          ctx.fill();

          ctx.fillStyle = '#fff6cc';
          ctx.beginPath();
          ctx.arc(sunProj.x, sunProj.y, 7, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
      }

      // Top Compass Tape HUD
      ctx.save();
      ctx.fillStyle = 'rgba(15, 25, 35, 0.78)';
      ctx.fillRect(0, 0, w, 40);
      ctx.fillStyle = '#e8f0f6';
      ctx.font = 'bold 12px monospace';
      ctx.textAlign = 'left';
      ctx.fillText(
        'AZ ' + state.camera.azimuthDeg.toFixed(0) + '° (' + formatAzimuthCardinal(state.camera.azimuthDeg, state.lang) + ')' +
        '  ALT ' + state.camera.pitchDeg.toFixed(0) + '°',
        10,
        16
      );
      ctx.textAlign = 'right';
      ctx.fillStyle = state.headingOffsetDeg !== 0 ? '#e9c46a' : '#9bb0c2';
      ctx.fillText(
        'Offset ' + (state.headingOffsetDeg >= 0 ? '+' : '') + state.headingOffsetDeg + '°  FOV ' + state.camera.fovVDeg + '°',
        w - 10,
        16
      );
      ctx.textAlign = 'left';
      ctx.fillStyle = '#9bb0c2';
      ctx.font = '11px sans-serif';
      ctx.fillText(
        (state.location.name || state.location.cityId) + ' (' + state.location.lat.toFixed(2) + ', ' + state.location.lon.toFixed(2) + ')  ' + state.targetDate,
        10,
        33
      );
      ctx.restore();

      // Center Reticle
      var cx = w / 2;
      var cy = h / 2;
      ctx.save();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.9)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(cx, cy, 14, 0, Math.PI * 2);
      ctx.moveTo(cx - 22, cy);
      ctx.lineTo(cx - 7, cy);
      ctx.moveTo(cx + 7, cy);
      ctx.lineTo(cx + 22, cy);
      ctx.moveTo(cx, cy - 22);
      ctx.lineTo(cx, cy - 7);
      ctx.moveTo(cx, cy + 7);
      ctx.lineTo(cx, cy + 22);
      ctx.stroke();
      ctx.restore();
    }

    // ---- Polar Sunpath Canvas Rendering ----
    function renderSunpathDiagram() {
      var w = sunpathCanvas.width;
      var h = sunpathCanvas.height;
      var ctx = spCtx;
      var isLight = state.theme === 'light';

      var bgColor = isLight ? '#ffffff' : '#13202c';
      var ringColor = isLight ? '#cbd5e1' : '#2c4054';
      var textColor = isLight ? '#334155' : '#b7cadb';
      var shadowFill = isLight ? 'rgba(30, 41, 59, 0.32)' : 'rgba(0, 180, 216, 0.22)';
      var shadowStroke = isLight ? '#0284c7' : '#00b4d8';

      ctx.clearRect(0, 0, w, h);
      ctx.fillStyle = bgColor;
      ctx.fillRect(0, 0, w, h);

      var cx = w / 2;
      var cy = h / 2;
      var radius = Math.min(w, h) * 0.4;
      var opts = { centerX: cx, centerY: cy, radius: radius, orientation: state.polarOrientation };

      // Concentric altitude circles (0, 30, 60 deg)
      ctx.strokeStyle = ringColor;
      ctx.lineWidth = 1;
      var rings = [0, 30, 60];
      for (var ri = 0; ri < rings.length; ri++) {
        var r = radius * ((90 - rings[ri]) / 90);
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.stroke();

        ctx.fillStyle = textColor;
        ctx.font = '10px sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText(rings[ri] + '°', cx + 4, cy - r + 11);
      }

      // Azimuth spokes every 45 deg
      for (var az = 0; az < 360; az += 45) {
        var outer = Analysis.projectSkyPointToPolar({ azimuthDeg: az, altitudeDeg: 0 }, opts);
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(outer.x, outer.y);
        ctx.strokeStyle = ringColor;
        ctx.stroke();
      }

      // Cardinal labels around outer ring
      var cardinals = [
        { az: 0, ja: 'N (北)', en: 'N' },
        { az: 90, ja: 'E (東)', en: 'E' },
        { az: 180, ja: 'S (南)', en: 'S' },
        { az: 270, ja: 'W (西)', en: 'W' }
      ];
      ctx.font = 'bold 12px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      for (var ci = 0; ci < cardinals.length; ci++) {
        var pos = Analysis.projectSkyPointToPolar(
          { azimuthDeg: cardinals[ci].az, altitudeDeg: 0 },
          { centerX: cx, centerY: cy, radius: radius + 18, orientation: state.polarOrientation }
        );
        ctx.fillStyle = cardinals[ci].az === 180 ? '#d99b1e' : textColor;
        ctx.fillText(state.lang === 'en' ? cardinals[ci].en : cardinals[ci].ja, pos.x, pos.y);
      }

      // Draw Skyline Obstruction Shadow Ring (outer horizon ring to skyline contour)
      ctx.save();
      ctx.beginPath();
      // Outer circle clockwise
      ctx.arc(cx, cy, radius, 0, Math.PI * 2, false);
      // Inner clear-sky boundary counter-clockwise? Using evenodd fill rule is super clean!
      var n = state.skyline.length;
      for (var bi = 0; bi <= n; bi++) {
        var bAz = (bi % n) * (360 / n);
        var bAlt = state.skyline[bi % n];
        var pt = Analysis.projectSkyPointToPolar({ azimuthDeg: bAz, altitudeDeg: bAlt }, opts);
        if (bi === 0) ctx.moveTo(pt.x, pt.y);
        else ctx.lineTo(pt.x, pt.y);
      }
      ctx.closePath();
      ctx.fillStyle = shadowFill;
      ctx.fill('evenodd');

      // Skyline stroke
      ctx.beginPath();
      for (var si = 0; si <= n; si++) {
        var sAz = (si % n) * (360 / n);
        var sAlt = state.skyline[si % n];
        var spt = Analysis.projectSkyPointToPolar({ azimuthDeg: sAz, altitudeDeg: sAlt }, opts);
        if (si === 0) ctx.moveTo(spt.x, spt.y);
        else ctx.lineTo(spt.x, spt.y);
      }
      ctx.strokeStyle = shadowStroke;
      ctx.lineWidth = 1.8;
      ctx.stroke();
      ctx.restore();

      // Draw Seasonal Sunpath Arcs
      function drawPolarTrack(pathObj, color, dash) {
        if (!pathObj || !pathObj.aboveHorizonPoints.length) return;
        ctx.save();
        ctx.strokeStyle = color;
        ctx.lineWidth = 2.2;
        ctx.setLineDash(dash);
        ctx.beginPath();
        for (var i = 0; i < pathObj.aboveHorizonPoints.length; i++) {
          var p = Analysis.projectSkyPointToPolar(pathObj.aboveHorizonPoints[i], opts);
          if (i === 0) ctx.moveTo(p.x, p.y);
          else ctx.lineTo(p.x, p.y);
        }
        ctx.stroke();
        ctx.setLineDash([]);

        // Noon dot
        if (pathObj.solarNoon && pathObj.solarNoon.altitudeDeg > 0) {
          var np = Analysis.projectSkyPointToPolar(pathObj.solarNoon, opts);
          ctx.fillStyle = color;
          ctx.beginPath();
          ctx.arc(np.x, np.y, 3.5, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      if (state.dailyPaths) {
        drawPolarTrack(state.dailyPaths.winter, '#00b4d8', [3, 3]);
        drawPolarTrack(state.dailyPaths.equinox, '#06d6a0', [7, 3, 2, 3]);
        drawPolarTrack(state.dailyPaths.summer, '#ef476f', [7, 4]);
        drawPolarTrack(state.dailyPaths.today, '#e9b930', []);
      }

      // Current Sun Marker
      var curSun = Solar.getSolarPosition(state.location.lat, state.location.lon, new Date());
      if (curSun.altitudeDeg > 0) {
        var sp = Analysis.projectSkyPointToPolar(curSun, opts);
        ctx.fillStyle = '#ffd166';
        ctx.strokeStyle = '#0f1923';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(sp.x, sp.y, 6, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
    }

    // ---- Chart.js Monthly Bar Chart ----
    function renderSunshineChart() {
      if (!sunshineChartEl || typeof Chart === 'undefined' || !state.monthly) return;

      var isLight = state.theme === 'light';
      var tickColor = isLight ? '#334155' : '#b7cadb';
      var gridColor = isLight ? 'rgba(15, 23, 42, 0.1)' : 'rgba(255, 255, 255, 0.1)';

      var labels = state.monthly.map(function (m) {
        return state.lang === 'en' ? m.labelEn : m.labelJa;
      });
      var theoryData = state.monthly.map(function (m) { return m.theoreticalHours; });
      var actualData = state.monthly.map(function (m) { return m.actualHours; });

      if (state.chart) {
        state.chart.destroy();
        state.chart = null;
      }

      state.chart = new Chart(sunshineChartEl.getContext('2d'), {
        type: 'bar',
        data: {
          labels: labels,
          datasets: [
            {
              label: t('chartTheoretical'),
              data: theoryData,
              backgroundColor: isLight ? 'rgba(2, 132, 199, 0.25)' : 'rgba(0, 180, 216, 0.28)',
              borderColor: isLight ? 'rgba(2, 132, 199, 0.7)' : 'rgba(0, 180, 216, 0.7)',
              borderWidth: 1,
              borderRadius: 4
            },
            {
              label: t('chartActual'),
              data: actualData,
              backgroundColor: isLight ? '#d99b1e' : '#e9c46a',
              borderColor: isLight ? '#b47d11' : '#ffd166',
              borderWidth: 1,
              borderRadius: 4
            }
          ]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: {
            legend: {
              labels: {
                color: tickColor,
                font: { size: 11 }
              }
            }
          },
          scales: {
            x: {
              ticks: { color: tickColor, font: { size: 10 } },
              grid: { display: false }
            },
            y: {
              beginAtZero: true,
              suggestedMax: 16,
              ticks: { color: tickColor, font: { size: 10 } },
              grid: { color: gridColor }
            }
          }
        }
      });
    }

    // ---- Interaction Bindings ----
    function syncManualSkylineSlider() {
      if (!manualAzSlider || !manualAltSlider) return;
      var az = Number(manualAzSlider.value);
      var alt = Math.round(Analysis.getSkylineAltitude(state.skyline, az));
      manualAltSlider.value = String(alt);
      if (manualAzOut) manualAzOut.textContent = az + '° (' + formatAzimuthCardinal(az, state.lang) + ')';
      if (manualAltOut) manualAltOut.textContent = alt + '°';
    }

    // Drag-to-pan on AR Canvas
    var dragState = { active: false, lastX: 0, lastY: 0 };
    arCanvas.addEventListener('pointerdown', function (ev) {
      dragState.active = true;
      dragState.lastX = ev.clientX;
      dragState.lastY = ev.clientY;
      if (arCanvas.setPointerCapture) {
        try { arCanvas.setPointerCapture(ev.pointerId); } catch (e) {}
      }
    });
    arCanvas.addEventListener('pointermove', function (ev) {
      if (!dragState.active) return;
      var dx = ev.clientX - dragState.lastX;
      var dy = ev.clientY - dragState.lastY;
      dragState.lastX = ev.clientX;
      dragState.lastY = ev.clientY;

      if (!lifecycle.getState().arRunning) {
        state.camera.azimuthDeg = Analysis.normalizeAzimuth(state.camera.azimuthDeg - dx * 0.35);
        state.camera.rawHeadingDeg = state.camera.azimuthDeg;
        state.camera.pitchDeg = Analysis.clamp(state.camera.pitchDeg + dy * 0.3, -20, 85);
      } else {
        // Horizontal drag in AR adjusts manual heading offset directly!
        state.headingOffsetDeg = Math.round(Analysis.clamp(state.headingOffsetDeg - dx * 0.3, -180, 180));
        sensorCtrl.setHeadingOffset(state.headingOffsetDeg);
        if (headingOffsetSlider) headingOffsetSlider.value = String(state.headingOffsetDeg);
        if (headingOffsetOut) headingOffsetOut.textContent = (state.headingOffsetDeg >= 0 ? '+' : '') + state.headingOffsetDeg + '°';
      }
    });
    function endDrag() { dragState.active = false; }
    arCanvas.addEventListener('pointerup', endDrag);
    arCanvas.addEventListener('pointercancel', endDrag);

    // Record skyline point (tap or hold)
    var holdTimer = null;
    function recordCurrentReticle() {
      var az = state.camera.azimuthDeg;
      var alt = Math.max(0, state.camera.pitchDeg);
      state.skyline = Analysis.recordSkylinePoint(state.skyline, az, alt, { mode: 'set' });
      recomputeSolarAndSunshine();
      syncManualSkylineSlider();
      setStatus(t('msgPointRecorded').replace('{az}', az.toFixed(0)).replace('{alt}', alt.toFixed(0)));
    }

    if (recordPointBtn) {
      recordPointBtn.addEventListener('pointerdown', function () {
        recordCurrentReticle();
        holdTimer = setInterval(recordCurrentReticle, 220);
      });
      var stopHold = function () {
        if (holdTimer) {
          clearInterval(holdTimer);
          holdTimer = null;
        }
      };
      recordPointBtn.addEventListener('pointerup', stopHold);
      recordPointBtn.addEventListener('pointerleave', stopHold);
      recordPointBtn.addEventListener('pointercancel', stopHold);
    }

    function loadDemoSkyline() {
      state.skyline = Analysis.createDemoUrbanSkyline();
      recomputeSolarAndSunshine();
      syncManualSkylineSlider();
      setStatus(t('msgDemoLoaded'));
    }

    function clearSkyline() {
      state.skyline = Analysis.createEmptySkyline(Limits.SKYLINE_BIN_COUNT);
      recomputeSolarAndSunshine();
      syncManualSkylineSlider();
      setStatus(t('msgSkylineCleared'));
    }

    if (loadDemoBtn) loadDemoBtn.addEventListener('click', loadDemoSkyline);
    if (loadDemoAnalysisBtn) loadDemoAnalysisBtn.addEventListener('click', loadDemoSkyline);
    if (clearSkylineBtn) clearSkylineBtn.addEventListener('click', clearSkyline);
    if (clearSkylineAnalysisBtn) clearSkylineAnalysisBtn.addEventListener('click', clearSkyline);

    if (calibrateSunBtn) {
      calibrateSunBtn.addEventListener('click', function () {
        var curSun = Solar.getSolarPosition(state.location.lat, state.location.lon, new Date());
        if (lifecycle.getState().arRunning) {
          var delta = curSun.azimuthDeg - state.camera.rawHeadingDeg;
          while (delta > 180) delta -= 360;
          while (delta < -180) delta += 360;
          state.headingOffsetDeg = Math.round(Analysis.clamp(delta, -180, 180));
          sensorCtrl.setHeadingOffset(state.headingOffsetDeg);
          if (headingOffsetSlider) headingOffsetSlider.value = String(state.headingOffsetDeg);
          if (headingOffsetOut) headingOffsetOut.textContent = (state.headingOffsetDeg >= 0 ? '+' : '') + state.headingOffsetDeg + '°';
          setStatus(t('msgCalibratedSensor').replace('{offset}', String(state.headingOffsetDeg)));
        } else {
          state.camera.azimuthDeg = curSun.azimuthDeg;
          state.camera.pitchDeg = Analysis.clamp(curSun.altitudeDeg, 5, 80);
          setStatus(t('msgCalibratedSim'));
        }
      });
    }

    function startLiveAr() {
      lifecycle.activateAr(cameraVideo, function (sample) {
        state.camera.rawHeadingDeg = sample.rawHeadingDeg;
        state.camera.azimuthDeg = sample.azimuthDeg;
        state.camera.pitchDeg = sample.pitchDeg;
        state.camera.rollDeg = sample.rollDeg;
      }).then(function (res) {
        if (res && res.ok) {
          setStatus(t('msgCameraOk'));
        } else {
          setStatus(t('msgCameraFail'));
        }
      });
    }

    if (toggleCameraBtn) {
      toggleCameraBtn.addEventListener('click', function () {
        if (lifecycle.getState().arRunning) {
          lifecycle.switchToSimulator();
          setStatus(t('statusReady'));
        } else {
          startLiveAr();
        }
      });
    }

    if (headingOffsetSlider) {
      headingOffsetSlider.addEventListener('input', function () {
        state.headingOffsetDeg = Number(headingOffsetSlider.value) || 0;
        sensorCtrl.setHeadingOffset(state.headingOffsetDeg);
        if (!lifecycle.getState().arRunning) {
          state.camera.azimuthDeg = Analysis.applyHeadingOffset(state.camera.rawHeadingDeg, state.headingOffsetDeg);
        }
        if (headingOffsetOut) headingOffsetOut.textContent = (state.headingOffsetDeg >= 0 ? '+' : '') + state.headingOffsetDeg + '°';
      });
    }

    if (resetOffsetBtn) {
      resetOffsetBtn.addEventListener('click', function () {
        state.headingOffsetDeg = 0;
        sensorCtrl.setHeadingOffset(0);
        if (headingOffsetSlider) headingOffsetSlider.value = '0';
        if (headingOffsetOut) headingOffsetOut.textContent = '0°';
      });
    }

    if (fovSlider) {
      fovSlider.addEventListener('input', function () {
        state.camera.fovVDeg = Number(fovSlider.value) || Limits.DEFAULT_FOV_V_DEG;
        if (fovOut) fovOut.textContent = state.camera.fovVDeg + '°';
      });
    }

    function bindTrackCheck(el, key) {
      if (!el) return;
      el.addEventListener('change', function () {
        state.tracks[key] = el.checked;
      });
    }
    bindTrackCheck(showTodayTrack, 'today');
    bindTrackCheck(showSummerTrack, 'summer');
    bindTrackCheck(showEquinoxTrack, 'equinox');
    bindTrackCheck(showWinterTrack, 'winter');

    // Location & Date Controls
    if (citySelect) {
      citySelect.addEventListener('change', function () {
        if (citySelect.value === 'custom') return;
        var city = Limits.getCityById(citySelect.value);
        state.location = {
          cityId: city.id,
          name: state.lang === 'en' ? city.nameEn : city.nameJa,
          lat: city.lat,
          lon: city.lon,
          tzOffsetMinutes: city.tzOffsetMinutes
        };
        if (latInput) latInput.value = String(city.lat);
        if (lonInput) lonInput.value = String(city.lon);
        recomputeSolarAndSunshine();
      });
    }

    function onLatLonChange() {
      var lat = Analysis.clamp(Number(latInput.value), Limits.MIN_LAT, Limits.MAX_LAT);
      var lon = Analysis.clamp(Number(lonInput.value), Limits.MIN_LON, Limits.MAX_LON);
      state.location = {
        cityId: 'custom',
        name: t('customCity'),
        lat: lat,
        lon: lon,
        tzOffsetMinutes: Math.round(lon / 15) * 60
      };
      if (citySelect) citySelect.value = 'custom';
      recomputeSolarAndSunshine();
    }
    if (latInput) latInput.addEventListener('change', onLatLonChange);
    if (lonInput) lonInput.addEventListener('change', onLatLonChange);

    if (dateInput) {
      dateInput.value = state.targetDate;
      dateInput.addEventListener('change', function () {
        if (dateInput.value) {
          state.targetDate = dateInput.value;
          recomputeSolarAndSunshine();
        }
      });
    }

    if (gpsBtn) {
      gpsBtn.addEventListener('click', function () {
        sensorCtrl.requestLocation(8000).then(function (res) {
          if (res && res.ok) {
            state.location = {
              cityId: 'custom',
              name: 'GPS',
              lat: Number(res.lat.toFixed(5)),
              lon: Number(res.lon.toFixed(5)),
              tzOffsetMinutes: Math.round(res.lon / 15) * 60
            };
            if (latInput) latInput.value = String(state.location.lat);
            if (lonInput) lonInput.value = String(state.location.lon);
            if (citySelect) citySelect.value = 'custom';
            recomputeSolarAndSunshine();
            setStatus(t('msgGpsOk').replace('{lat}', state.location.lat.toFixed(4)).replace('{lon}', state.location.lon.toFixed(4)));
          } else {
            setStatus(t('msgGpsFail'));
          }
        });
      });
    }

    // Tabs
    function selectTab(tabName) {
      state.activeTab = tabName;
      var isAr = tabName === 'ar';
      if (tabAr) tabAr.setAttribute('aria-selected', String(isAr));
      if (tabAnalysis) tabAnalysis.setAttribute('aria-selected', String(!isAr));
      if (panelAr) panelAr.hidden = !isAr;
      if (panelAnalysis) panelAnalysis.hidden = isAr;

      lifecycle.handleTabChange(tabName);
      if (!isAr) {
        renderSunpathDiagram();
        renderSunshineChart();
        syncManualSkylineSlider();
      }
    }
    if (tabAr) tabAr.addEventListener('click', function () { selectTab('ar'); });
    if (tabAnalysis) tabAnalysis.addEventListener('click', function () { selectTab('analysis'); });

    if (polarOrientationBtn) {
      polarOrientationBtn.addEventListener('click', function () {
        state.polarOrientation = state.polarOrientation === 'south' ? 'north' : 'south';
        polarOrientationBtn.textContent = state.polarOrientation === 'south' ? t('polarSouthUp') : t('polarNorthUp');
        renderSunpathDiagram();
      });
    }

    if (manualAzSlider && manualAltSlider) {
      manualAzSlider.addEventListener('input', syncManualSkylineSlider);
      manualAltSlider.addEventListener('input', function () {
        var az = Number(manualAzSlider.value);
        var alt = Number(manualAltSlider.value);
        if (manualAltOut) manualAltOut.textContent = alt + '°';
        state.skyline = Analysis.recordSkylinePoint(state.skyline, az, alt, { mode: 'set' });
        recomputeSolarAndSunshine();
      });
    }

    // Export & Import
    function getPayload() {
      return Exporter.buildExportPayload({
        location: state.location,
        targetDate: state.targetDate,
        headingOffsetDeg: state.headingOffsetDeg,
        fovVDeg: state.camera.fovVDeg,
        polarOrientation: state.polarOrientation,
        skyline: state.skyline,
        seasonal: state.seasonal,
        monthly: state.monthly
      });
    }

    if (exportArPngBtn) {
      exportArPngBtn.addEventListener('click', function () {
        renderArFrame();
        Exporter.canvasToPngBlob(arCanvas).then(function (blob) {
          if (blob) {
            Exporter.downloadBlob(blob, 'sunpath_ar_' + Exporter.formatTimestampSlug() + '.png');
            setStatus(t('msgExportOk'));
          }
        });
      });
    }

    if (exportSunpathPngBtn) {
      exportSunpathPngBtn.addEventListener('click', function () {
        renderSunpathDiagram();
        Exporter.canvasToPngBlob(sunpathCanvas).then(function (blob) {
          if (blob) {
            Exporter.downloadBlob(blob, 'sunpath_diagram_' + Exporter.formatTimestampSlug() + '.png');
            setStatus(t('msgExportOk'));
          }
        });
      });
    }

    if (exportCsvBtn) {
      exportCsvBtn.addEventListener('click', function () {
        var csv = Exporter.buildSunshineCsv(getPayload());
        Exporter.downloadBlob(new Blob([csv], { type: 'text/csv;charset=utf-8' }), 'sunpath_daylight_' + Exporter.formatTimestampSlug() + '.csv');
        setStatus(t('msgExportOk'));
      });
    }

    if (exportJsonBtn) {
      exportJsonBtn.addEventListener('click', function () {
        var json = Exporter.serializeExportJson(getPayload());
        Exporter.downloadBlob(new Blob([json], { type: 'application/json;charset=utf-8' }), 'sunpath_backup_' + Exporter.formatTimestampSlug() + '.json');
        setStatus(t('msgExportOk'));
      });
    }

    if (exportZipBtn) {
      exportZipBtn.addEventListener('click', function () {
        renderArFrame();
        renderSunpathDiagram();
        var payload = getPayload();
        var slug = Exporter.formatTimestampSlug();
        Promise.all([
          Exporter.canvasToPngBlob(arCanvas),
          Exporter.canvasToPngBlob(sunpathCanvas)
        ]).then(function (blobs) {
          return Exporter.buildZipBlob([
            { name: 'sunpath_backup.json', content: Exporter.serializeExportJson(payload) },
            { name: 'sunpath_daylight.csv', content: Exporter.buildSunshineCsv(payload) },
            { name: 'sunpath_ar.png', content: blobs[0] },
            { name: 'sunpath_diagram.png', content: blobs[1] }
          ]);
        }).then(function (zipBlob) {
          Exporter.downloadBlob(zipBlob, 'sunpath_report_' + slug + '.zip');
          setStatus(t('msgExportOk'));
        }).catch(function (err) {
          setStatus(String(err));
        });
      });
    }

    if (shareReportBtn) {
      shareReportBtn.addEventListener('click', function () {
        renderSunpathDiagram();
        Exporter.canvasToPngBlob(sunpathCanvas).then(function (blob) {
          var files = blob && typeof File !== 'undefined' ? [new File([blob], 'sunpath_diagram.png', { type: 'image/png' })] : [];
          return Exporter.shareFiles(files, t('appTitle'), state.location.name + ' ' + state.targetDate);
        }).then(function (res) {
          if (!res || !res.ok) {
            setStatus(t('msgShareUnsupported'));
          }
        });
      });
    }

    if (importJsonInput) {
      importJsonInput.addEventListener('change', function () {
        var file = importJsonInput.files && importJsonInput.files[0];
        if (!file) return;
        file.text().then(function (text) {
          var parsed = Importer.parseImportJson(text);
          if (!parsed.ok) {
            setStatus(t('msgImportFail') + parsed.error);
            return;
          }
          var d = parsed.data;
          state.location = d.location;
          state.targetDate = d.targetDate;
          state.headingOffsetDeg = d.headingOffsetDeg;
          state.camera.fovVDeg = d.fovVDeg;
          state.polarOrientation = d.polarOrientation;
          state.skyline = d.skyline;

          if (latInput) latInput.value = String(d.location.lat);
          if (lonInput) lonInput.value = String(d.location.lon);
          if (dateInput) dateInput.value = d.targetDate;
          if (headingOffsetSlider) headingOffsetSlider.value = String(d.headingOffsetDeg);
          if (headingOffsetOut) headingOffsetOut.textContent = (d.headingOffsetDeg >= 0 ? '+' : '') + d.headingOffsetDeg + '°';
          if (fovSlider) fovSlider.value = String(d.fovVDeg);
          if (fovOut) fovOut.textContent = d.fovVDeg + '°';
          populateCitySelect();
          recomputeSolarAndSunshine();
          syncManualSkylineSlider();
          setStatus(t('msgImportOk'));
        }).finally(function () {
          importJsonInput.value = '';
        });
      });
    }

    // Theme, Language & Help Modal (with inert management)
    if (themeToggle) {
      themeToggle.addEventListener('click', function () {
        state.theme = state.theme === 'dark' ? 'light' : 'dark';
        applyTheme();
      });
    }

    if (langToggle) {
      langToggle.addEventListener('click', function () {
        state.lang = state.lang === 'ja' ? 'en' : 'ja';
        applyLang();
      });
    }

    function openHelpModal() {
      if (!helpModal) return;
      if (helpModalBody) helpModalBody.innerHTML = getHelpContentHtml(state.lang);
      helpModal.hidden = false;
      if (mainContent) mainContent.inert = true;
      if (closeHelpBtn) closeHelpBtn.focus();
    }

    function closeHelpModal() {
      if (!helpModal) return;
      helpModal.hidden = true;
      if (mainContent) mainContent.inert = false;
      if (helpBtn) helpBtn.focus();
    }

    if (helpBtn) helpBtn.addEventListener('click', openHelpModal);
    if (closeHelpBtn) closeHelpBtn.addEventListener('click', closeHelpModal);
    if (helpModal) {
      helpModal.addEventListener('click', function (ev) {
        if (ev.target === helpModal) closeHelpModal();
      });
    }
    document.addEventListener('keydown', function (ev) {
      if (ev.key === 'Escape' && helpModal && !helpModal.hidden) {
        closeHelpModal();
      }
    });

    // Global visibilitychange / pagehide cleanup
    document.addEventListener('visibilitychange', function () {
      lifecycle.handleVisibilityChange(document.visibilityState);
    });
    window.addEventListener('pagehide', function () {
      lifecycle.handlePageHide();
    });

    // Initialize UI & start animation loop
    if (latInput) latInput.value = String(state.location.lat);
    if (lonInput) lonInput.value = String(state.location.lon);
    if (dateInput) dateInput.value = state.targetDate;

    applyTheme();
    applyLang();
    recomputeSolarAndSunshine();
    syncManualSkylineSlider();

    if (state.mode === 'ar') {
      startLiveAr();
    }

    function tick() {
      if (state.activeTab === 'ar') {
        renderArFrame();
      }
      requestAnimationFrame(tick);
    }
    requestAnimationFrame(tick);
  }

  return {
    I18N: I18N,
    getHelpContentHtml: getHelpContentHtml,
    formatAzimuthCardinal: formatAzimuthCardinal,
    createLifecycleController: createLifecycleController,
    initApp: initApp
  };
});
