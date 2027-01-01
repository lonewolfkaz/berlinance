// Светлая или тёмная тема. Сначала как на устройстве, кнопка внизу страницы меняет её.
// В браузере хранится одно слово, dark или light, и только если выбор отличается от устройства
{
  const root = document.documentElement
  const device = matchMedia('(prefers-color-scheme: dark)')
  const name = (dark) => dark ? 'dark' : 'light'
  const saved = () => {
    try { return localStorage.getItem('theme') } catch { return null }
  }

  const apply = (theme = saved()) => {
    root.dataset.theme = theme === 'dark' || theme === 'light' ? theme : name(device.matches)
    // Цвет панели браузера на телефоне
    for (const meta of document.querySelectorAll('meta[name="theme-color"]')) meta.content = root.dataset.theme === 'dark' ? '#0b0c0e' : '#c3c8ce'
  }

  const toggle = () => {
    const theme = name(root.dataset.theme !== 'dark')
    try {
      if (theme === name(device.matches)) localStorage.removeItem('theme')
      else localStorage.setItem('theme', theme)
    } catch { /* Хранилище закрыто: тема поменяется только на этой странице */ }
    if (document.startViewTransition && !matchMedia('(prefers-reduced-motion: reduce)').matches) document.startViewTransition(() => apply(theme))
    else apply(theme)
  }

  apply()
  device.addEventListener('change', () => apply())
  addEventListener('storage', () => apply())
  addEventListener('pageshow', () => apply())
  document.addEventListener('click', (event) => {
    if (event.target.closest?.('.theme')) toggle()
  })
}
