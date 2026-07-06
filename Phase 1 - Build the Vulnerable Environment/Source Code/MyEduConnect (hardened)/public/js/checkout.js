(function () {

  // ── Tab switching ───────────────────────────────────────────────────────────
  function switchTab(m) {
    var isCard  = m === 'card';
    document.getElementById('panel-card').style.display = isCard ? 'block' : 'none';
    document.getElementById('panel-bank').style.display = isCard ? 'none'  : 'block';

    var tabCard = document.getElementById('tab-card');
    var tabBank = document.getElementById('tab-bank');

    if (isCard) {
      tabCard.style.cssText += ';border-color:var(--klein);background:rgba(0,47,167,.15);color:var(--text)';
      tabBank.style.cssText += ';border-color:var(--border);background:transparent;color:var(--text-2)';
    } else {
      tabBank.style.cssText += ';border-color:var(--klein);background:rgba(0,47,167,.15);color:var(--text)';
      tabCard.style.cssText += ';border-color:var(--border);background:transparent;color:var(--text-2)';
    }
  }

  document.getElementById('tab-card').addEventListener('click', function () { switchTab('card'); });
  document.getElementById('tab-bank').addEventListener('click', function () { switchTab('bank'); });

  // ── Card number: digits only, formatted as 4-4-4-4 ─────────────────────────
  var cardInput = document.getElementById('card_number');
  if (cardInput) {
    cardInput.addEventListener('input', function () {
      var pos    = this.selectionStart;
      var before = this.value.length;
      var digits = this.value.replace(/[^0-9]/g, '').slice(0, 16);
      var groups = digits.match(/.{1,4}/g) || [];
      this.value = groups.join(' ');
      // keep cursor roughly in place after re-formatting
      var after  = this.value.length;
      this.setSelectionRange(pos + (after - before), pos + (after - before));
    });
  }

  // ── Expiry: digits only, auto-insert '/' after MM ──────────────────────────
  var expiryInput = document.getElementById('expiry');
  if (expiryInput) {
    expiryInput.addEventListener('input', function (e) {
      var raw    = this.value;
      var digits = raw.replace(/[^0-9]/g, '').slice(0, 4);
      this.value = digits.length >= 3
        ? digits.slice(0, 2) + '/' + digits.slice(2)
        : digits.length === 2 && raw.slice(-1) !== '/'
          ? digits + '/'
          : digits;
    });

    // Allow backspacing over the slash cleanly
    expiryInput.addEventListener('keydown', function (e) {
      if (e.key === 'Backspace' && this.value.endsWith('/')) {
        this.value = this.value.slice(0, -1);
        e.preventDefault();
      }
    });
  }

})();
