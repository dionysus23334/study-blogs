(function () {
  var currentChapter = 'all';
  var searchInput = document.getElementById('ml-search');
  var emptyState = document.getElementById('ml-empty');
  var buttons = document.querySelectorAll('.ml-filter-btn');
  var chapters = document.querySelectorAll('.ml-chapter');

  function applyFilter() {
    var q = searchInput ? searchInput.value.trim().toLowerCase() : '';
    var totalVisible = 0;

    chapters.forEach(function (sec) {
      var id = sec.getAttribute('data-chapter');
      var chapterMatch = (currentChapter === 'all' || currentChapter === id);
      if (!chapterMatch) {
        sec.classList.add('is-hidden');
        return;
      }

      var items = sec.querySelectorAll('.ml-card, .ml-term');
      var visibleInSec = 0;
      items.forEach(function (item) {
        var hit = !q || item.innerText.toLowerCase().indexOf(q) !== -1;
        item.classList.toggle('is-hidden', !hit);
        if (hit) visibleInSec++;
      });

      sec.classList.toggle('is-hidden', visibleInSec === 0);
      totalVisible += visibleInSec;
    });

    if (emptyState) {
      emptyState.classList.toggle('is-hidden', totalVisible > 0);
    }
  }

  buttons.forEach(function (btn) {
    btn.addEventListener('click', function () {
      currentChapter = btn.getAttribute('data-target') || 'all';
      buttons.forEach(function (b) { b.classList.remove('is-active'); });
      btn.classList.add('is-active');
      applyFilter();
    });
  });

  if (searchInput) {
    searchInput.addEventListener('input', applyFilter);
  }
})();
