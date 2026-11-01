// Picks light or dark before the page paints, so there is no flash.
// The homepage build embeds this exact source with a SHA-256 CSP authorization.
(function () {
  var t = null
  try { t = localStorage.getItem('strr-theme') } catch (e) {}
  if (t !== 'light' && t !== 'dark') t = matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
  document.documentElement.dataset.theme = t
  // Reserve the scroll story while its enhancement loads. Its text remains
  // visible by default; a failed first-party module switches to compact layout.
  document.documentElement.dataset.enhancement = 'pending'
  document.addEventListener('error', function (event) {
    var script = event.target
    if (script && script.tagName === 'SCRIPT' && /\/assets\/main-[^/]+\.js(?:[?#]|$)/.test(script.src)) {
      document.documentElement.dataset.enhancement = 'failed'
    }
  }, true)
})()
