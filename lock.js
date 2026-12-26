// Открывает зашифрованные страницы. Ключ живёт только в памяти вкладки, в браузере ничего не сохраняется
const bytes = (text) => Uint8Array.from(atob(text), (char) => char.charCodeAt(0))
const form = document.querySelector('form')
const input = document.querySelector('#password')
const error = document.querySelector('#error')
let key
let salt
let current = location.pathname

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

const show = async (next, hash) => {
  const keep = await loadStyles(next)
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
  error.textContent = ''
  const page = document.querySelector('#page')
  try {
    const candidate = await makeKey(input.value, page.dataset)
    const next = await decrypt(page, candidate)
    key = candidate
    salt = page.dataset.salt
    await show(next, location.hash)
  } catch {
    error.textContent = error.dataset.text
    input.select()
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
