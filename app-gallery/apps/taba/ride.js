/* 先估这一程 — write a destination, read a practice figure, preview a hail.
   Nothing is stored. No network, map, payment, or location calls.
   A refresh returns to an empty destination. */

(function () {
  var root = document.getElementById('ride');
  if (!root) return;

  function byId(id) { return document.getElementById(id); }

  var notice = byId('ride-notice');
  var input = byId('dest');
  var confirmBtn = byId('dest-confirm');
  var fieldHint = byId('field-hint');
  var sheet = byId('sheet');
  var estimatePlace = byId('estimate-place');
  var fareKrw = byId('fare-krw');
  var fareTwd = byId('fare-twd');
  var mapEnd = byId('map-end');
  var callBtn = byId('call');
  var finding = byId('finding');
  var driver = byId('driver');
  var driverName = byId('driver-name');
  var cabMark = byId('cab-mark');
  var again = byId('again');
  var explain = byId('explain');
  var statusEl = byId('ride-status');
  var boardStatus = byId('board-status');
  var live = byId('live-status');
  var chips = root.querySelectorAll('.chip');

  if (!notice || !input || !confirmBtn || !fieldHint || !sheet || !estimatePlace || !fareKrw || !fareTwd || !mapEnd || !callBtn || !finding || !driver || !driverName || !cabMark || !again || !explain || !statusEl || !boardStatus || !live) return;

  var lang = (document.documentElement.lang || '').toLowerCase().indexOf('en') === 0 ? 'en' : 'zh';

  var places = {
    museum: {
      id: 'museum',
      zh: '练习行程 · 江边美术馆',
      en: 'Practice ride · Riverside Museum',
      shortZh: '江边',
      shortEn: 'Riverside',
      krw: '12,400',
      twd: '280',
      driverZh: '河纸',
      driverEn: 'Reed',
      stripe: '07'
    },
    station: {
      id: 'station',
      zh: '练习行程 · 旧车站西出口',
      en: 'Practice ride · Old Station West Exit',
      shortZh: '西出口',
      shortEn: 'West exit',
      krw: '8,600',
      twd: '190',
      driverZh: '西口',
      driverEn: 'West',
      stripe: '12'
    }
  };

  var ladder = [
    { krw: '6,800', twd: '150', stripe: '03', driverZh: '阿南', driverEn: 'Nan' },
    { krw: '9,400', twd: '210', stripe: '19', driverZh: '纸灯', driverEn: 'Lamp' },
    { krw: '11,200', twd: '250', stripe: '21', driverZh: '北岸', driverEn: 'North' },
    { krw: '14,600', twd: '330', stripe: '04', driverZh: '纸南', driverEn: 'Sheet' },
    { krw: '17,800', twd: '400', stripe: '16', driverZh: '灯芯', driverEn: 'Wick' }
  ];

  var copy = lang === 'en'
    ? {
        statusEmpty: 'No destination yet',
        statusWriting: 'Writing the destination on the paper',
        statusEstimated: 'First, see what this ride might cost',
        statusFinding: 'Finding a cab (demo)',
        statusDriver: 'The driver is on the way (demo)',
        explainEmpty: 'This ride is still blank. Name the place in your own words, then press Write it — or tap Riverside Museum or Old Station West Exit. Both places are invented. A practice estimate appears only after the name is set.',
        explainWriting: 'The name is going onto the paper. The figure that follows is a practice estimate, not a meter.',
        explainEstimated: 'The won figure and the Taiwan-dollar hint are practice numbers. The caption says they are not a live fare, and they are not an exchange rate. Call a taxi only changes the words on this page.',
        explainFinding: 'The paper is finding a cab. That line stays on this page. Nothing is sent.',
        explainDriver: 'The driver is invented. The blue stripe is a mark drawn on the paper, not a plate record. Estimate another ride clears the destination.',
        needName: 'Name a place first.',
        fareSpoken: function (ride) {
          return 'Practice estimate, KRW ' + ride.krw + ', TWD practice hint ' + ride.twd + '. Not a live fare, and not an exchange rate.';
        },
        mark: function (n) { return 'Paper mark · Blue stripe ' + n; }
      }
    : {
        statusEmpty: '还没有目的地',
        statusWriting: '正在把目的地写上纸面',
        statusEstimated: '先看这一程大概要多少',
        statusFinding: '正在找车（演示）',
        statusDriver: '司机正在过来（演示）',
        explainEmpty: '这一程还是空白。用自己的话写下要去的地方，再按「写上」；也可以点江边美术馆或旧车站西出口。两处都是编的。名字落在纸上之后，才出现练习估算。',
        explainWriting: '名字正在写上纸面。接下来的数字是练习估算，不是计价器。',
        explainEstimated: '纸上的韩元和台币提示都是练习数字。旁边写着不是实时车费，也不是汇率。叫车只改这一页上的字。',
        explainFinding: '纸面正在找车。这一行停在这一页上，不会发出去。',
        explainDriver: '过来的司机是编的。蓝条是画在纸上的车记，不是牌照档案。再估一程会把目的地擦掉。',
        needName: '先写下要去的地方。',
        fareSpoken: function (ride) {
          return '练习估算，韩元 ' + ride.krw + '，台币练习提示 ' + ride.twd + '。不是实时车费，也不是汇率。';
        },
        mark: function (n) { return '纸面车记 · 蓝条 ' + n; }
      };

  var state = 'empty';
  var current = null;
  var pending = false;
  var token = 0;

  function prefersReduced() {
    try {
      return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    } catch (err) {
      return false;
    }
  }

  function say(message) {
    var spoken = message;
    if (live.textContent === spoken) spoken += '\u200B';
    live.textContent = spoken;
  }

  function show(el, on) {
    if (!el) return;
    el.hidden = !on;
    el.setAttribute('aria-hidden', on ? 'false' : 'true');
    try { el.inert = !on; } catch (err) {}
  }

  function showHint(message) {
    fieldHint.hidden = !message;
    fieldHint.textContent = message || '';
  }

  function setBusy(on) {
    pending = on;
    if (on) root.setAttribute('aria-busy', 'true');
    else root.removeAttribute('aria-busy');
    input.disabled = on;
    confirmBtn.disabled = on;
    again.disabled = on;
    for (var i = 0; i < chips.length; i++) chips[i].disabled = on;
  }

  function setPressed(id) {
    for (var i = 0; i < chips.length; i++) {
      var chip = chips[i];
      chip.setAttribute('aria-pressed', chip.getAttribute('data-place') === id ? 'true' : 'false');
    }
  }

  function sanitize(raw) {
    var text = String(raw || '')
      .replace(/[\u0000-\u001F\u007F\u200B-\u200F\u202A-\u202E\u2066-\u2069]/g, '')
      .replace(/\s+/g, ' ')
      .trim();
    if (text.length > 42) text = text.slice(0, 42).replace(/\s+$/, '');
    return text;
  }

  function norm(value) {
    return String(value || '').replace(/\s+/g, '').toLowerCase();
  }

  function shorten(text) {
    var clean = String(text || '')
      .replace(/^练习行程\s*·\s*/, '')
      .replace(/^practice ride\s*·\s*/i, '')
      .trim();
    if (clean.length > 8) return clean.slice(0, 8) + '…';
    return clean || text;
  }

  function asRide(place) {
    return {
      id: place.id,
      label: lang === 'en' ? place.en : place.zh,
      short: lang === 'en' ? place.shortEn : place.shortZh,
      krw: place.krw,
      twd: place.twd,
      driver: lang === 'en' ? place.driverEn : place.driverZh,
      mark: copy.mark(place.stripe)
    };
  }

  function matchPlace(text) {
    var key = norm(text);
    var ids = ['museum', 'station'];
    for (var i = 0; i < ids.length; i++) {
      var place = places[ids[i]];
      if (key === norm(place.zh) || key === norm(place.en)) return asRide(place);
    }
    return null;
  }

  function customRide(text) {
    var sum = 0;
    for (var i = 0; i < text.length; i++) sum += text.charCodeAt(i);
    var row = ladder[sum % ladder.length];
    return {
      id: '',
      label: text,
      short: shorten(text),
      krw: row.krw,
      twd: row.twd,
      driver: lang === 'en' ? row.driverEn : row.driverZh,
      mark: copy.mark(row.stripe)
    };
  }

  function statusFor(name) {
    if (name === 'writing') return copy.statusWriting;
    if (name === 'estimated') return copy.statusEstimated;
    if (name === 'finding') return copy.statusFinding;
    if (name === 'hailed') return copy.statusDriver;
    return copy.statusEmpty;
  }

  function explainFor(name) {
    if (name === 'writing') return copy.explainWriting;
    if (name === 'estimated') return copy.explainEstimated;
    if (name === 'finding') return copy.explainFinding;
    if (name === 'hailed') return copy.explainDriver;
    return copy.explainEmpty;
  }

  function paint() {
    root.setAttribute('data-state', state);
    var line = statusFor(state);
    statusEl.textContent = line;
    boardStatus.textContent = line;
    explain.textContent = explainFor(state);
    if (current) {
      estimatePlace.textContent = current.label;
      fareKrw.textContent = current.krw;
      fareTwd.textContent = current.twd;
      mapEnd.textContent = current.short;
      driverName.textContent = current.driver;
      cabMark.textContent = current.mark;
    }
    var settled = state === 'estimated' || state === 'finding' || state === 'hailed';
    show(sheet, settled);
    show(callBtn, state === 'estimated');
    show(finding, state === 'finding');
    show(driver, state === 'hailed');
    setPressed(current && current.id ? current.id : '');
  }

  function reveal(el) {
    if (!el || !el.getBoundingClientRect) return;
    var rect = el.getBoundingClientRect();
    var header = 84;
    var viewH = window.innerHeight || 0;
    if (!viewH) return;
    if (rect.top >= header + 8 && rect.bottom <= viewH - 12) return;
    try {
      el.scrollIntoView({ block: 'nearest', behavior: prefersReduced() ? 'auto' : 'smooth' });
    } catch (err) {
      el.scrollIntoView(false);
    }
  }

  function sameRide(ride) {
    if (!current) return false;
    if (state !== 'estimated' && state !== 'hailed') return false;
    if (ride.id && current.id === ride.id) return true;
    return !ride.id && current.label === ride.label;
  }

  function choose(ride) {
    if (pending || sameRide(ride)) return;
    showHint('');
    input.value = ride.label;
    token += 1;
    var mine = token;
    current = ride;
    if (prefersReduced()) {
      state = 'estimated';
      setBusy(false);
      paint();
      say(copy.statusEstimated + ' ' + copy.fareSpoken(ride));
      reveal(sheet);
      return;
    }
    state = 'writing';
    setBusy(true);
    paint();
    say(copy.statusWriting);
    window.setTimeout(function () {
      if (mine !== token) return;
      state = 'estimated';
      setBusy(false);
      paint();
      say(copy.statusEstimated + ' ' + copy.fareSpoken(ride));
      reveal(sheet);
    }, 400);
  }

  function hail() {
    if (pending || state !== 'estimated' || !current) return;
    token += 1;
    var mine = token;
    var ride = current;
    if (prefersReduced()) {
      state = 'hailed';
      setBusy(false);
      paint();
      say(copy.statusDriver + ' ' + ride.driver);
      reveal(driver);
      return;
    }
    state = 'finding';
    setBusy(true);
    paint();
    say(copy.statusFinding);
    window.setTimeout(function () {
      if (mine !== token) return;
      state = 'hailed';
      setBusy(false);
      paint();
      say(copy.statusDriver + ' ' + ride.driver);
      reveal(driver);
    }, 700);
  }

  function resetAll() {
    if (pending) return;
    token += 1;
    current = null;
    state = 'empty';
    input.value = '';
    showHint('');
    setBusy(false);
    paint();
    say(copy.statusEmpty);
    try { input.focus(); } catch (err) {}
  }

  function commitTyped() {
    if (pending) return;
    var text = sanitize(input.value);
    input.value = text;
    if (!text) {
      showHint(copy.needName);
      say(copy.needName);
      return;
    }
    choose(matchPlace(text) || customRide(text));
  }

  confirmBtn.addEventListener('click', commitTyped);

  input.addEventListener('keydown', function (event) {
    if (event.key !== 'Enter') return;
    event.preventDefault();
    commitTyped();
  });

  input.addEventListener('input', function () {
    if (pending) return;
    if (fieldHint.textContent) showHint('');
    if (!current) return;
    if (input.value.trim() !== current.label) {
      token += 1;
      current = null;
      state = 'empty';
      paint();
    }
  });

  for (var c = 0; c < chips.length; c++) {
    chips[c].addEventListener('click', function (event) {
      var chip = event.currentTarget;
      if (pending || chip.disabled) return;
      var place = places[chip.getAttribute('data-place')];
      if (!place) return;
      choose(asRide(place));
    });
  }

  callBtn.addEventListener('click', hail);
  again.addEventListener('click', resetAll);

  paint();
  say(notice.textContent.replace(/\s+/g, ' ').trim() + ' ' + copy.statusEmpty);
})();
