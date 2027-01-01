// Открывает зашифрованные страницы. Ключ живёт только в памяти вкладки, в браузере ничего не сохраняется
const bytes = (text) => Uint8Array.from(atob(text), (char) => char.charCodeAt(0))
const form = document.querySelector('form')
const input = document.querySelector('#password')
const error = document.querySelector('#error')
const button = document.querySelector('.lock__film')
const files = new URL('lock/', document.currentScript.src)
let key
let salt
let current = location.pathname

// Фильм за полем пароля. Первый кадр уже стоит фоном, поэтому фильм не спешит и ничему не мешает:
// без него страница выглядит так же, просто снег не падает
const tall = matchMedia('(max-aspect-ratio: 3/4)')
const calm = matchMedia('(prefers-reduced-motion: reduce)')
let video
let paused = false

const stopFilm = () => {
  if (!video) return
  const old = video
  video = undefined
  old.pause()
  old.replaceChildren()
  old.load()
  old.remove()
  button.hidden = true
}

const startFilm = () => {
  stopFilm()
  if (key || calm.matches || navigator.connection?.saveData) return
  const film = Object.assign(document.createElement('video'), { className: 'lock__video', muted: true, loop: true, playsInline: true, disablePictureInPicture: true, disableRemotePlayback: true })
  film.ariaHidden = 'true'
  film.tabIndex = -1
  const name = tall.matches ? 'tall' : 'wide'
  for (const [end, type] of [['av1.mp4', 'video/mp4; codecs="av01.0.08M.08"'], ['mp4', 'video/mp4; codecs="avc1.640028"']]) {
    film.append(Object.assign(document.createElement('source'), { src: new URL(`${name}.${end}`, files).href, type }))
  }
  film.addEventListener('playing', () => {
    film.classList.add('lock__video_playing')
    button.hidden = film !== video
  }, { once: true })
  video = film
  document.querySelector('.lock__scene').prepend(film)
  if (!paused) film.play().catch(() => { /* Режим экономии: остаётся первый кадр */ })
}

button.addEventListener('click', () => {
  paused = !paused
  button.ariaLabel = paused ? button.dataset.play : button.dataset.pause
  button.classList.toggle('lock__film_paused', paused)
  if (paused) video?.pause()
  else video?.play().catch(() => {})
})
tall.addEventListener('change', startFilm)
calm.addEventListener('change', startFilm)
document.addEventListener('visibilitychange', () => {
  if (document.hidden) video?.pause()
  else if (!paused) video?.play().catch(() => {})
})
if (document.readyState === 'complete') startFilm()
else addEventListener('load', startFilm, { once: true })

// Скрипт темы красит панель браузера в цвет сайта, а здесь всегда ночь
const paintBar = () => {
  if (!key) for (const meta of document.querySelectorAll('meta[name="theme-color"]')) meta.content = '#1d1822'
}
paintBar()
addEventListener('pageshow', paintBar)
// С клавиатурой удобно печатать сразу. На телефоне она закрыла бы сцену
if (matchMedia('(hover: hover) and (pointer: fine)').matches) input.focus({ preventScroll: true })

const makeKey = async (password, { salt, rounds }) => {
  const clean = password.replace(/[\s-]/g, '').toLowerCase()
  const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(clean), 'PBKDF2', false, ['deriveKey'])
  const options = { name: 'PBKDF2', hash: 'SHA-256', salt: bytes(salt), iterations: Number(rounds) }
  return crypto.subtle.deriveKey(options, base, { name: 'AES-GCM', length: 256 }, false, ['decrypt'])
}

const decrypt = async (page, pageKey) => {
  const data = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: bytes(page.dataset.iv) }, pageKey, bytes(page.innerHTML))
  return new DOMParser().parseFromString(new TextDecoder().decode(data), 'text/html')
}

const sheets = (root) => [...root.querySelectorAll('link[rel="stylesheet"]')]

// Стили, которые уже загружены, остаются на месте, новых ждём. Иначе страница мигает без оформления, а анимация шапки дёргается
const loadStyles = async (next) => {
  const loaded = new Map(sheets(document).map((link) => [link.getAttribute('href'), link]))
  const keep = new Set()
  const waiting = []
  let last
  for (const { href } of sheets(next).map((link) => ({ href: link.getAttribute('href') }))) {
    let link = loaded.get(href)
    // Порядок стилей важен, поэтому стоящий не на месте файл подключаем заново
    if (!link || (last && !(last.compareDocumentPosition(link) & Node.DOCUMENT_POSITION_FOLLOWING))) {
      link = Object.assign(document.createElement('link'), { rel: 'stylesheet' })
      link.setAttribute('href', href)
      waiting.push(new Promise((resolve) => { link.onload = link.onerror = resolve }))
      if (last) last.after(link)
      else document.head.prepend(link)
    }
    keep.add(link)
    last = link
  }
  await Promise.all(waiting)
  return keep
}

const show = async (next, hash, smooth = false) => {
  const keep = await loadStyles(next)
  const change = () => swap(next, hash, keep)
  if (smooth && document.startViewTransition && !calm.matches) await document.startViewTransition(change).updateCallbackDone
  else change()
}

const swap = (next, hash, keep) => {
  stopFilm()
  // Политика страницы с паролем продолжает действовать, вторая запретила бы загрузку следующих страниц
  for (const node of next.querySelectorAll('meta[http-equiv="Content-Security-Policy"], link[rel="stylesheet"], script')) node.remove()
  for (const node of [...document.head.childNodes]) if (!keep.has(node)) node.remove()
  document.head.append(...document.adoptNode(next.head).childNodes)
  document.documentElement.lang = next.documentElement.lang
  document.body.replaceWith(document.adoptNode(next.body))
  // Скрипт темы красит панель браузера заново
  dispatchEvent(new Event('pageshow'))
  const target = hash && document.getElementById(decodeURIComponent(hash.slice(1)))
  if (target) target.scrollIntoView()
  else scrollTo(0, 0)
}

const open = async (url, push) => {
  try {
    const answer = await fetch(url.pathname)
    const page = new DOMParser().parseFromString(await answer.text(), 'text/html').querySelector('#page')
    // Пароль уже сменили: загружаем страницу заново, она попросит новый
    if (page?.dataset.salt !== salt) throw new Error('salt')
    const next = await decrypt(page, key)
    if (push) history.pushState(null, '', url)
    current = url.pathname
    await show(next, url.hash)
    const main = document.querySelector('main')
    if (!url.hash) main?.focus({ preventScroll: true })
  } catch {
    location.assign(url)
  }
}

form.addEventListener('submit', async (event) => {
  event.preventDefault()
  if (form.ariaBusy === 'true') return
  form.ariaBusy = 'true'
  error.textContent = ''
  input.removeAttribute('aria-invalid')
  const page = document.querySelector('#page')
  try {
    const candidate = await makeKey(input.value, page.dataset)
    const next = await decrypt(page, candidate)
    key = candidate
    salt = page.dataset.salt
    await show(next, location.hash, true)
  } catch {
    error.textContent = error.dataset.text
    input.ariaInvalid = 'true'
    input.select()
  } finally {
    form.ariaBusy = 'false'
  }
})

document.addEventListener('click', (event) => {
  const link = event.target.closest?.('a[href]')
  if (!key || !link || event.defaultPrevented || event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
  const url = new URL(link.href)
  if (url.origin !== location.origin || link.target || (url.pathname === location.pathname && url.hash)) return
  event.preventDefault()
  open(url, true)
})

addEventListener('popstate', () => {
  if (key && location.pathname !== current) open(new URL(location.href), false)
})
