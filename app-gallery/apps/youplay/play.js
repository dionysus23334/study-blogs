/* 还在播 — fold the short slips, then lock the paper.
   Nothing is stored. No network calls. No audio.
   Refresh puts the slips back and leaves the screen open. */

(function () {
  var root = document.getElementById('play');
  if (!root) return;

  function byId(id) { return document.getElementById(id); }

  var notice = byId('play-notice');
  var stage = byId('stage');
  var slipSlot = byId('slip-slot');
  var shorts = byId('shorts');
  var lockface = byId('lockface');
  var nowbar = byId('nowbar');
  var explain = byId('explain');
  var shortsBtn = byId('shorts-switch');
  var lockBtn = byId('lock-switch');
  var shortsLabel = byId('shorts-label');
  var lockLabel = byId('lock-label');
  var statusEl = byId('play-status');
  var live = byId('live-status');

  if (!notice || !stage || !slipSlot || !shorts || !lockface || !nowbar || !explain || !shortsBtn || !lockBtn || !shortsLabel || !lockLabel || !statusEl || !live) return;

  var lang = (document.documentElement.lang || '').toLowerCase().indexOf('en') === 0 ? 'en' : 'zh';
  var copy = lang === 'en'
    ? {
        explainShown: 'The short slips are still stacked under the long piece, competing for the blank paper. Put them away first. Locking the screen does not stop the long piece.',
        explainAway: 'The short slips have folded away. Only the practice feature remains on the paper. You can lock the screen; its name stays after the paper dims.',
        explainLocked: 'The paper is locked. 21:14 is written on this sheet; it is not this device\'s clock. The slim bar means the long piece is still playing. This page has no sound. Unlock to return to the view you left.',
        putAway: 'Put the shorts away',
        bringBack: 'Bring the shorts back',
        hiding: 'Folding them away',
        showing: 'Bringing them back',
        lock: 'Lock the screen',
        unlock: 'Unlock the screen',
        locking: 'Locking',
        unlocking: 'Unlocking',
        statusShown: 'The short clips are still in the way',
        statusAway: 'Only the piece you came for remains',
        statusLocked: 'The screen is locked; the long piece is still playing',
        statusHiding: 'The short slips are folding',
        statusShowing: 'The short slips are coming back',
        statusLocking: 'The paper is dimming',
        statusUnlocking: 'The paper is opening'
      }
    : {
        explainShown: '短纸条还叠在长片底下，抢这一页的空白。先把它们收起来。锁屏不会把这条长片停掉。',
        explainAway: '短纸条已经折走。纸面上只剩这条练习长片。可以锁屏，暗下去之后它的名字还在。',
        explainLocked: '纸面锁上了。21:14 是写在这张纸上的，不是这台设备的时钟。细条表示长片还在播，这一页没有声音。再打开，就回到刚才的样子。',
        putAway: '收起短片',
        bringBack: '把短片放回来',
        hiding: '正在收起',
        showing: '正在放回',
        lock: '锁屏',
        unlock: '打开屏幕',
        locking: '正在锁屏',
        unlocking: '正在打开',
        statusShown: '短片还堆在旁边',
        statusAway: '只留下你进来要看的那一条',
        statusLocked: '锁屏了，长片还在播',
        statusHiding: '短片正在折起来',
        statusShowing: '短片正在回到旁边',
        statusLocking: '纸面正在暗下去',
        statusUnlocking: '纸面正在打开'
      };

  var shortsAway = false;
  var locked = false;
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

  function conceal(el, off) {
    if (!el) return;
    el.setAttribute('aria-hidden', off ? 'true' : 'false');
    try { el.inert = !!off; } catch (err) {}
  }

  function statusText() {
    if (locked) return copy.statusLocked;
    if (shortsAway) return copy.statusAway;
    return copy.statusShown;
  }

  function explainText() {
    if (locked) return copy.explainLocked;
    if (shortsAway) return copy.explainAway;
    return copy.explainShown;
  }

  function paint() {
    root.setAttribute('data-shorts', shortsAway ? 'away' : 'shown');
    root.setAttribute('data-lock', locked ? 'locked' : 'open');
    explain.textContent = explainText();
    shortsLabel.textContent = shortsAway ? copy.bringBack : copy.putAway;
    lockLabel.textContent = locked ? copy.unlock : copy.lock;
    shortsBtn.setAttribute('aria-pressed', shortsAway ? 'true' : 'false');
    lockBtn.setAttribute('aria-pressed', locked ? 'true' : 'false');
    statusEl.textContent = statusText();
    conceal(stage, locked);
    conceal(lockface, !locked);
    conceal(nowbar, !locked);
    conceal(shorts, shortsAway || locked);
  }

  function setBusy(on) {
    if (on) {
      root.setAttribute('aria-busy', 'true');
      shortsBtn.setAttribute('aria-disabled', 'true');
      lockBtn.setAttribute('aria-disabled', 'true');
    } else {
      root.removeAttribute('aria-busy');
      shortsBtn.removeAttribute('aria-disabled');
      lockBtn.removeAttribute('aria-disabled');
    }
  }

  function showInterim(intent) {
    if (intent === 'hide' || intent === 'show') {
      shortsLabel.textContent = intent === 'hide' ? copy.hiding : copy.showing;
      statusEl.textContent = intent === 'hide' ? copy.statusHiding : copy.statusShowing;
    } else {
      lockLabel.textContent = intent === 'lock' ? copy.locking : copy.unlocking;
      statusEl.textContent = intent === 'lock' ? copy.statusLocking : copy.statusUnlocking;
    }
    say(statusEl.textContent);
  }

  function revealPhone() {
    var bezel = root.querySelector('.phone-bezel');
    if (!bezel || !bezel.getBoundingClientRect) return;
    var rect = bezel.getBoundingClientRect();
    var header = 84;
    var viewH = window.innerHeight || 0;
    if (!viewH) return;
    var visible = Math.min(rect.bottom, viewH) - Math.max(rect.top, header);
    var need = Math.min(rect.height, Math.max(viewH - header, 1));
    if (visible >= need * 0.72) return;
    try {
      bezel.scrollIntoView({ block: 'start', behavior: prefersReduced() ? 'auto' : 'smooth' });
    } catch (err) {
      bezel.scrollIntoView(true);
    }
  }

  function finishRun() {
    paint();
    setBusy(false);
    pending = false;
    say(statusText());
  }

  function run(intent, begin, end) {
    if (pending) return;
    pending = true;
    setBusy(true);
    if (prefersReduced()) {
      end();
      finishRun();
      revealPhone();
      return;
    }
    showInterim(intent);
    begin();
    revealPhone();
    root.classList.add('is-wait');
    root.setAttribute('data-intent', intent);
    var mine = ++token;
    window.setTimeout(function () {
      if (mine !== token) return;
      end();
      root.classList.remove('is-wait');
      root.removeAttribute('data-intent');
      finishRun();
    }, 400);
  }

  shortsBtn.addEventListener('click', function () {
    if (pending || shortsBtn.getAttribute('aria-disabled') === 'true') return;
    var nextAway = !shortsAway;
    run(nextAway ? 'hide' : 'show', function () {
      shortsBtn.setAttribute('aria-pressed', nextAway ? 'true' : 'false');
      if (!nextAway) {
        shortsAway = false;
        root.setAttribute('data-shorts', 'shown');
        conceal(shorts, locked);
      }
    }, function () {
      shortsAway = nextAway;
    });
  });

  lockBtn.addEventListener('click', function () {
    if (pending || lockBtn.getAttribute('aria-disabled') === 'true') return;
    var nextLocked = !locked;
    run(nextLocked ? 'lock' : 'unlock', function () {
      lockBtn.setAttribute('aria-pressed', nextLocked ? 'true' : 'false');
      conceal(stage, nextLocked);
      conceal(lockface, !nextLocked);
      conceal(nowbar, !nextLocked);
      conceal(shorts, shortsAway || nextLocked);
    }, function () {
      locked = nextLocked;
    });
  });

  paint();
  say(notice.textContent.replace(/\s+/g, ' ').trim() + ' ' + statusText());
})();
