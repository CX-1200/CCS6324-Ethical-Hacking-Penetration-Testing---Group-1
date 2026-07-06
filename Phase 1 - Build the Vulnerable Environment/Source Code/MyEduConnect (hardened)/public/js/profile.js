document.getElementById('profileForm').addEventListener('submit', function (e) {
  e.preventDefault();
  var msg = document.getElementById('formMsg');
  msg.innerHTML = '';

  fetch('/student/profile', {
    method:  'POST',
    headers: { 'Content-Type': 'application/json' },
    body:    JSON.stringify({
      full_name: document.getElementById('full_name').value,
      school:    document.getElementById('school').value
    })
  })
  .then(function (res) { return res.json(); })
  .then(function (data) {
    if (data.success) {
      msg.innerHTML = '<div class="alert alert-success" style="margin-top:.6rem">✅ Profile updated!</div>';
      setTimeout(function () { location.reload(); }, 1200);
    } else {
      msg.innerHTML = '<div class="alert alert-danger" style="margin-top:.6rem">❌ ' +
                      (data.error || 'Update failed') + '</div>';
    }
  })
  .catch(function () {
    msg.innerHTML = '<div class="alert alert-danger" style="margin-top:.6rem">❌ Network error. Please try again.</div>';
  });
});
