(function () {

  // ── 1. Show banners for server-redirect errors (page load) ──────────────
  var params = new URLSearchParams(window.location.search);
  if (params.get('error')      === '1') showErr('Invalid username or password. Please try again.');
  if (params.get('registered') === '1') showOk('Account created! You can now sign in.');
  if (params.get('err'))               showErr(decodeURIComponent(params.get('err')));

  function showErr(msg)  { show('msgErr',  msg); }
  function showOk(msg)   { show('msgOk',   msg); }
  function showWarn(msg) { show('msgWarn', msg); }

  function show(id, msg) {
    ['msgErr', 'msgOk', 'msgWarn'].forEach(function (i) {
      var el = document.getElementById(i);
      if (el) { el.classList.remove('show'); el.textContent = ''; }
    });
    var el = document.getElementById(id);
    if (el) { el.textContent = msg; el.classList.add('show'); }
  }

  // ── 2. Form submit via fetch ─────────────────────────────────────────────
  var form      = document.getElementById('loginForm');
  var submitBtn = document.getElementById('submitBtn');

  form.addEventListener('submit', function (e) {
    e.preventDefault();

    var username = document.getElementById('username').value.trim();
    var password = document.getElementById('password').value;

    if (!username || !password) {
      showErr('Please enter your username and password.');
      return;
    }

    submitBtn.disabled    = true;
    submitBtn.textContent = 'Signing in…';

    fetch('/login', {
      method:   'POST',
      headers:  { 'Content-Type': 'application/x-www-form-urlencoded' },
      body:     'username=' + encodeURIComponent(username) +
                '&password=' + encodeURIComponent(password),
      redirect: 'follow'
    })
    .then(function (res) {
      var ct = res.headers.get('content-type') || '';

      if (ct.indexOf('application/json') !== -1) {
        return res.json().then(function (data) {
          var msg = data.error || 'Too many attempts. Please wait a moment and try again.';
          if (msg.toLowerCase().indexOf('too many') !== -1) {
            showWarn('⏳ Too many login attempts. Please wait 15 minutes and try again.');
          } else {
            showErr(msg);
          }
          submitBtn.disabled    = false;
          submitBtn.textContent = 'Sign In';
        });
      }

      var finalUrl = res.url;
      if (finalUrl.indexOf('/login') !== -1) {
        var p = new URL(finalUrl);
        if (p.searchParams.get('error') === '1') {
          showErr('Invalid username or password. Please try again.');
        } else if (p.searchParams.get('err')) {
          showErr(decodeURIComponent(p.searchParams.get('err')));
        } else {
          showErr('Login failed. Please try again.');
        }
        submitBtn.disabled    = false;
        submitBtn.textContent = 'Sign In';
      } else {
        window.location.href = finalUrl;
      }
    })
    .catch(function () {
      showErr('Network error. Please check your connection and try again.');
      submitBtn.disabled    = false;
      submitBtn.textContent = 'Sign In';
    });
  });

  // ── 3. Password visibility toggle ───────────────────────────────────────
  document.getElementById('pwToggle').addEventListener('click', function (e) {
    e.preventDefault();
    e.stopPropagation();
    var input   = document.getElementById('password');
    var eyeShow = document.getElementById('eyeShow');
    var eyeHide = document.getElementById('eyeHide');
    var hidden  = input.type === 'password';
    input.type            = hidden ? 'text'    : 'password';
    eyeShow.style.display = hidden ? 'none'    : '';
    eyeHide.style.display = hidden ? ''        : 'none';
    input.focus();
  });

  // ── 4. Theme label ───────────────────────────────────────────────────────
  function updateThemeLabel() {
    var theme = document.documentElement.getAttribute('data-theme') || 'dark';
    var label = document.getElementById('themeLabel');
    if (label) label.textContent = theme === 'dark' ? 'DARK MODE' : 'LIGHT MODE';
  }
  updateThemeLabel();
  document.getElementById('themeToggle').addEventListener('click', function () {
    setTimeout(updateThemeLabel, 50);
  });

})();
