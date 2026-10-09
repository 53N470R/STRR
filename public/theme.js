// Picks light or dark before the page paints, so there is no flash.
// The homepage build embeds this exact source with a SHA-256 CSP authorization.
(function () {
  var t = null
  try { t = localStorage.getItem('strr-theme') } catch (e) {}
  if (t !== 'light' && t !== 'dark') t = matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
  document.documentElement.dataset.theme = t
})()
