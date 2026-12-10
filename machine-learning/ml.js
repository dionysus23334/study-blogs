(function () {
  var input = document.getElementById('glossary-search');
  if (!input) return;
  var rows = document.querySelectorAll('#glossary-table tbody tr');
  var countEl = document.getElementById('glossary-count');

  function filter() {
    var q = input.value.trim().toLowerCase();
    var shown = 0;
    rows.forEach(function (tr) {
      var match = !q || tr.innerText.toLowerCase().indexOf(q) !== -1;
      tr.classList.toggle('is-hidden', !match);
      if (match) shown++;
    });
    if (countEl) {
      countEl.textContent = shown + ' / ' + rows.length + ' 条术语';
    }
  }

  input.addEventListener('input', filter);
  filter();
})();
