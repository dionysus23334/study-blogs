/* 这一单能不能免运 — add invented practice items, then read two practice lines.
   Nothing is stored. No network, checkout, payment, or store request.
   A refresh returns to an empty bag.
   Thresholds are practice figures from a 21 May 2026 public notice, not live rules. */

(function () {
  var root = document.getElementById('ship');
  if (!root) return;

  function byId(id) { return document.getElementById(id); }

  var notice = byId('ship-notice');
  var tabGlobal = byId('tab-global');
  var tabUs = byId('tab-us');
  var statusEl = byId('ship-status');
  var bagEmpty = byId('bag-empty');
  var bagList = byId('bag');
  var bagHint = byId('bag-hint');
  var subtotalEl = byId('subtotal');
  var meter = byId('meter');
  var fill = byId('meter-fill');
  var meterKicker = byId('meter-kicker');
  var meterRead = byId('meter-read');
  var explain = byId('explain');
  var boardStatus = byId('board-status');
  var boardRead = byId('board-read');
  var live = byId('live-status');
  var chips = root.querySelectorAll('.chip');

  if (!notice || !tabGlobal || !tabUs || !statusEl || !bagEmpty || !bagList || !bagHint || !subtotalEl || !meter || !fill || !meterKicker || !meterRead || !explain || !boardStatus || !boardRead || !live) return;

  var lang = (document.documentElement.lang || '').toLowerCase().indexOf('en') === 0 ? 'en' : 'zh';
  var LINES = { global: 60, us: 35 };
  var MAX = 8;
  var ITEMS = {
    mist: { price: 18, zh: '练习乳液 · 晨雾', en: 'Practice lotion · Morning Mist' },
    window: { price: 22, zh: '练习防晒 · 窗边', en: 'Practice sunscreen · Window Light' },
    pencil: { price: 28, zh: '练习唇膏 · 铅笔', en: 'Practice lip color · Pencil' }
  };

  var copy = lang === 'en'
    ? {
        global: 'Global practice',
        us: 'U.S. practice',
        globalLine: 'Global practice line',
        usLine: 'U.S. practice line',
        remove: 'Remove',
        removeLabel: function (name) { return 'Remove ' + name; },
        empty: 'The bag is empty',
        clear: 'This practice bag already clears the free-shipping line',
        short: function (n) { return '$' + n + ' short of the practice free-shipping line'; },
        full: 'This bag stops at eight lines.',
        join: '. ',
        explainEmpty: 'The bag is still empty. Tap Morning Mist, Window Light, or Pencil to put a practice item in. All three are invented. The Global practice line is $60, and the U.S. practice line is $35.',
        explainShort: 'The subtotal is still under this store’s practice line. Switch stores and the same bag is measured against the other line. The page does not switch for you.',
        explainShortSwitched: 'The same bag is still here. This store’s practice line is not met yet. The other line has already been read. Nothing is checked out.',
        explainClear: 'This store’s practice line is met. Switch stores to see whether the same bag clears the other line. There is no checkout and no address.',
        explainClearSwitched: 'The same bag is still here. This store’s practice line is met. The two lines are not the same. Nothing is checked out.'
      }
    : {
        global: '全球站练习',
        us: '美国站练习',
        globalLine: '全球站练习门槛',
        usLine: '美国站练习门槛',
        remove: '拿下',
        removeLabel: function (name) { return '拿下' + name; },
        empty: '袋子还是空的',
        clear: '这一单在练习里已经满免运门槛',
        short: function (n) { return '还差 $' + n + ' 才练习免运'; },
        full: '纸袋先写到八行。',
        join: '。',
        explainEmpty: '纸袋还是空的。点晨雾、窗边或铅笔，把一件练习商品放进去。三件都是编的。全球站的练习门槛是 $60，美国站是 $35。',
        explainShort: '小计还没到这一站的练习门槛。换到另一站，同一只袋子会按另一条线再量一次。页面不会自己换过去。',
        explainShortSwitched: '同一只袋子还在。这一站的练习门槛还没满。另一条线已经量过了。没有结账。',
        explainClear: '这一站的练习门槛已经满了。可以换一站，看同一只袋子够不够另一条线。没有结账，也没有地址。',
        explainClearSwitched: '同一只袋子还在。这一站的练习门槛已经满了。两条线并不一样。没有结账。'
      };

  var bag = [];
  var store = 'global';
  var switched = false;
  var seq = 0;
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

  function clean(value) {
    return String(value || '').replace(/\s+/g, ' ').trim();
  }

  function subtotal() {
    var sum = 0;
    var i;
    for (i = 0; i < bag.length; i++) sum += bag[i].price;
    return sum;
  }

  function statusText(sum, line) {
    if (!bag.length) return copy.empty;
    if (sum >= line) return copy.clear;
    return copy.short(line - sum);
  }

  function valueText(sum, line) {
    return statusText(sum, line) + copy.join + sum + ' / $' + line;
  }

  function explainText(sum, line) {
    if (!bag.length) return copy.explainEmpty;
    if (sum >= line) return switched ? copy.explainClearSwitched : copy.explainClear;
    return switched ? copy.explainShortSwitched : copy.explainShort;
  }

  function showFull(on) {
    bagHint.hidden = !on;
    bagHint.textContent = on ? copy.full : '';
  }

  function renderBag() {
    bagList.textContent = '';
    var i;
    for (i = 0; i < bag.length; i++) {
      var item = bag[i];
      var li = document.createElement('li');
      li.className = 'bag-line';
      var name = document.createElement('span');
      name.className = 'bag-name';
      name.textContent = item.label;
      var price = document.createElement('span');
      price.className = 'bag-price';
      price.textContent = '$' + item.price;
      var remove = document.createElement('button');
      remove.type = 'button';
      remove.className = 'bag-remove';
      remove.setAttribute('data-uid', String(item.uid));
      remove.textContent = copy.remove;
      remove.setAttribute('aria-label', copy.removeLabel(item.label));
      li.appendChild(name);
      li.appendChild(price);
      li.appendChild(remove);
      bagList.appendChild(li);
    }
    bagEmpty.hidden = bag.length > 0;
    bagList.hidden = bag.length === 0;
  }

  function paintTabs() {
    tabGlobal.setAttribute('aria-pressed', store === 'global' ? 'true' : 'false');
    tabUs.setAttribute('aria-pressed', store === 'us' ? 'true' : 'false');
    root.setAttribute('data-store', store);
  }

  function paintImmediate(sum, line) {
    if (!bag.length) switched = false;
    var text = statusText(sum, line);
    var state = !bag.length ? 'empty' : (sum >= line ? 'clear' : 'short');
    var name = store === 'us' ? copy.us : copy.global;
    statusEl.textContent = text;
    boardStatus.textContent = text;
    explain.textContent = explainText(sum, line);
    boardRead.textContent = name + ' · ' + sum + ' / $' + line;
    meterKicker.textContent = store === 'us' ? copy.usLine : copy.globalLine;
    meterRead.textContent = sum + ' / $' + line;
    subtotalEl.textContent = '$' + sum;
    meter.setAttribute('aria-valuemin', '0');
    meter.setAttribute('aria-valuemax', String(line));
    meter.setAttribute('aria-valuenow', String(Math.min(sum, line)));
    meter.setAttribute('aria-valuetext', valueText(sum, line));
    root.setAttribute('data-state', state);
    root.setAttribute('data-switched', switched ? 'true' : 'false');
    paintTabs();
  }

  function paintBar(sum, line) {
    var pct = line > 0 ? Math.min(100, (sum / line) * 100) : 0;
    fill.style.width = (Math.round(pct * 100) / 100) + '%';
  }

  function schedule(announce) {
    token += 1;
    var mine = token;
    var sum = subtotal();
    var line = LINES[store];
    paintImmediate(sum, line);
    if (announce) say(valueText(sum, line));
    window.setTimeout(function () {
      if (mine !== token) return;
      paintBar(sum, line);
    }, prefersReduced() ? 0 : 300);
  }

  function addItem(id) {
    var item = ITEMS[id];
    if (!item) return;
    if (bag.length >= MAX) {
      showFull(true);
      say(copy.full);
      return;
    }
    showFull(false);
    bag.push({
      uid: ++seq,
      price: item.price,
      label: lang === 'en' ? item.en : item.zh
    });
    renderBag();
    schedule(true);
  }

  function removeUid(uid) {
    var index = -1;
    var i;
    for (i = 0; i < bag.length; i++) {
      if (String(bag[i].uid) === String(uid)) index = i;
    }
    if (index < 0) return;
    bag.splice(index, 1);
    showFull(false);
    renderBag();
    schedule(true);
    var buttons = bagList.querySelectorAll('.bag-remove');
    if (buttons.length) {
      buttons[Math.min(index, buttons.length - 1)].focus();
      return;
    }
    var chip = root.querySelector('.chip');
    if (chip) chip.focus();
  }

  function selectStore(next) {
    if (next !== 'global' && next !== 'us') return;
    if (next === store) return;
    store = next;
    if (bag.length) switched = true;
    schedule(true);
  }

  tabGlobal.addEventListener('click', function () { selectStore('global'); });
  tabUs.addEventListener('click', function () { selectStore('us'); });

  var c;
  for (c = 0; c < chips.length; c++) {
    chips[c].addEventListener('click', function (event) {
      var button = event.currentTarget;
      if (!button) return;
      addItem(button.getAttribute('data-item'));
    });
  }

  bagList.addEventListener('click', function (event) {
    var target = event.target;
    var button = target && target.closest ? target.closest('.bag-remove') : null;
    if (!button || !bagList.contains(button)) return;
    removeUid(button.getAttribute('data-uid'));
  });

  renderBag();
  schedule(false);
  say(clean(notice.textContent) + ' ' + copy.empty);
})();
