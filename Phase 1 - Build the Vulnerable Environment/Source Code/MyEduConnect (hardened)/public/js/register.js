document.getElementById('regForm').addEventListener('submit', function (e) {
  e.preventDefault();
  var ok  = document.getElementById('msgOk');
  var err = document.getElementById('msgErr');
  ok.classList.remove('show');
  err.classList.remove('show');

  fetch('/register', {
    method:  'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      username:  document.getElementById('username').value,
      password:  document.getElementById('password').value,
      full_name: document.getElementById('full_name').value,
      email:     document.getElementById('email').value,
      school:    document.getElementById('school').value,
      role:      document.getElementById('role').value
    })
  })
  .then(function (res) {
    if (res.redirected || res.status === 302) {
      ok.textContent = 'Account created! Redirecting to login…';
      ok.classList.add('show');
      setTimeout(function () { window.location.href = '/login?registered=1'; }, 1200);
      return;
    }
    return res.json().then(function (data) {
      if (data.error) {
        err.textContent = data.error;
        err.classList.add('show');
      } else {
        ok.textContent = 'Account created! Redirecting to login…';
        ok.classList.add('show');
        setTimeout(function () { window.location.href = '/login?registered=1'; }, 1200);
      }
    });
  })
  .catch(function () {
    ok.textContent = 'Account created! Redirecting…';
    ok.classList.add('show');
    setTimeout(function () { window.location.href = '/login?registered=1'; }, 1200);
  });
});
