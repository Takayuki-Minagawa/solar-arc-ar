(function (root, factory) {
  'use strict';
  var api = factory();
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  } else {
    root.SunpathLimits = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  var APP_NAME = 'Sunpath-AR-Viewer';
  var APP_VERSION = '0.1.0';
  var SCHEMA_VERSION = 1;
  var PROFILE_STORAGE_KEY = 'sunpath_profile';
  var THEME_STORAGE_KEY = 'sunpath_theme';
  var LANG_STORAGE_KEY = 'sunpath_lang';

  var DEFAULT_FOV_V_DEG = 60;
  var MIN_FOV_V_DEG = 35;
  var MAX_FOV_V_DEG = 90;

  var SKYLINE_BIN_STEP_DEG = 5;
  var SKYLINE_BIN_COUNT = 72; // 360 / 5

  var MIN_LAT = -89.999;
  var MAX_LAT = 89.999;
  var MIN_LON = -180;
  var MAX_LON = 180;

  var DEFAULT_TZ_OFFSET_MINUTES = 540; // JST (UTC+9)
  var DEFAULT_SOLAR_STEP_MINUTES = 10;
  var DEFAULT_SUNSHINE_STEP_MINUTES = 5;

  var CITY_PRESETS = [
    { id: 'tokyo', nameJa: '東京', nameEn: 'Tokyo', lat: 35.6812, lon: 139.7671, tzOffsetMinutes: 540 },
    { id: 'sapporo', nameJa: '札幌', nameEn: 'Sapporo', lat: 43.0618, lon: 141.3545, tzOffsetMinutes: 540 },
    { id: 'sendai', nameJa: '仙台', nameEn: 'Sendai', lat: 38.2682, lon: 140.8694, tzOffsetMinutes: 540 },
    { id: 'nagoya', nameJa: '名古屋', nameEn: 'Nagoya', lat: 35.1815, lon: 136.9066, tzOffsetMinutes: 540 },
    { id: 'osaka', nameJa: '大阪', nameEn: 'Osaka', lat: 34.6937, lon: 135.5023, tzOffsetMinutes: 540 },
    { id: 'hiroshima', nameJa: '広島', nameEn: 'Hiroshima', lat: 34.3853, lon: 132.4553, tzOffsetMinutes: 540 },
    { id: 'fukuoka', nameJa: '福岡', nameEn: 'Fukuoka', lat: 33.5902, lon: 130.4017, tzOffsetMinutes: 540 },
    { id: 'naha', nameJa: '那覇', nameEn: 'Naha', lat: 26.2124, lon: 127.6809, tzOffsetMinutes: 540 }
  ];

  // Representative seasonal dates (month is 1-based)
  var KEY_DATES = {
    vernalEquinox: { id: 'vernalEquinox', month: 3, day: 20, labelJa: '春分', labelEn: 'Vernal Equinox' },
    summerSolstice: { id: 'summerSolstice', month: 6, day: 21, labelJa: '夏至', labelEn: 'Summer Solstice' },
    autumnalEquinox: { id: 'autumnalEquinox', month: 9, day: 23, labelJa: '秋分', labelEn: 'Autumnal Equinox' },
    winterSolstice: { id: 'winterSolstice', month: 12, day: 22, labelJa: '冬至', labelEn: 'Winter Solstice' }
  };

  // Realistic urban skyline preset (72 bins, 0..355 deg in 5 deg steps):
  // Mid-rise apartments to SSW-SSE (145..215 deg, ~34-46 deg), lower houses E/W, gaps between buildings.
  var DEMO_URBAN_SKYLINE = [
    12, 12, 14, 15, 16, 18, 18, 16, 14, 12, 10, 8,   // 0..55 (N..NE)
    8, 10, 14, 18, 22, 24, 24, 22, 18, 14, 12, 14,   // 60..115 (ENE..ESE)
    18, 22, 28, 34, 38, 42, 44, 44, 42, 38, 36, 40,  // 120..175 (SE..S)
    46, 46, 44, 40, 36, 32, 28, 24, 20, 18, 16, 18,  // 180..235 (S..SW)
    22, 26, 28, 26, 24, 20, 16, 14, 12, 10, 10, 12,  // 240..295 (WSW..WNW)
    14, 16, 18, 18, 16, 14, 14, 12, 12, 10, 10, 12   // 300..355 (NW..N)
  ];

  function getCityById(id) {
    for (var i = 0; i < CITY_PRESETS.length; i++) {
      if (CITY_PRESETS[i].id === id) return CITY_PRESETS[i];
    }
    return CITY_PRESETS[0];
  }

  return {
    APP_NAME: APP_NAME,
    APP_VERSION: APP_VERSION,
    SCHEMA_VERSION: SCHEMA_VERSION,
    PROFILE_STORAGE_KEY: PROFILE_STORAGE_KEY,
    THEME_STORAGE_KEY: THEME_STORAGE_KEY,
    LANG_STORAGE_KEY: LANG_STORAGE_KEY,
    DEFAULT_FOV_V_DEG: DEFAULT_FOV_V_DEG,
    MIN_FOV_V_DEG: MIN_FOV_V_DEG,
    MAX_FOV_V_DEG: MAX_FOV_V_DEG,
    SKYLINE_BIN_STEP_DEG: SKYLINE_BIN_STEP_DEG,
    SKYLINE_BIN_COUNT: SKYLINE_BIN_COUNT,
    MIN_LAT: MIN_LAT,
    MAX_LAT: MAX_LAT,
    MIN_LON: MIN_LON,
    MAX_LON: MAX_LON,
    DEFAULT_TZ_OFFSET_MINUTES: DEFAULT_TZ_OFFSET_MINUTES,
    DEFAULT_SOLAR_STEP_MINUTES: DEFAULT_SOLAR_STEP_MINUTES,
    DEFAULT_SUNSHINE_STEP_MINUTES: DEFAULT_SUNSHINE_STEP_MINUTES,
    CITY_PRESETS: CITY_PRESETS,
    KEY_DATES: KEY_DATES,
    DEMO_URBAN_SKYLINE: DEMO_URBAN_SKYLINE,
    getCityById: getCityById
  };
});
