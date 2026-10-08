// Picks light or dark before the page paints, so there is no flash.
// Kept in its own file (not inline) so the site can forbid inline scripts.
(function () {
  var t = null
  try { t = localStorage.getItem('strr-theme') } catch (e) {}
  if (t !== 'light' && t !== 'dark') t = matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
  document.documentElement.dataset.theme = t
})()
