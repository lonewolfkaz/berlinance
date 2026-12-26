// Свет на серебре в шапке плавно следует за мышью. На телефоне и при отключённой анимации скрипт ничего не делает
{
  const SLOPE = Math.tan(Math.PI / 12)
  const now = { x: 0, y: 0, light: 0 }
  const goal = { x: 0, y: 0, light: 0 }
  let shine
  let frame = 0

  // На главной серебряная вся страница, на остальных шапка до конца большого слова
  const height = (page) => {
    const word = page.classList.contains('page_theme_accent') ? page : page.querySelector('.cut_size_page')
    return word ? word.getBoundingClientRect().bottom - page.getBoundingClientRect().top : 0
  }

  const draw = () => {
    now.x += (goal.x - now.x) * 0.07
    now.y += (goal.y - now.y) * 0.07
    now.light += (goal.light - now.light) * 0.05
    if (!shine?.isConnected || (!goal.light && now.light < 0.01)) {
      shine?.remove()
      shine = undefined
      now.light = 0
      frame = 0
      return
    }
    const middle = shine.offsetHeight / 2
    shine.style.opacity = now.light.toFixed(3)
    shine.firstChild.style.transform = `translateX(${(now.x + (now.y - middle) * SLOPE).toFixed(1)}px) skewX(-15deg)`
    const still = Math.abs(goal.x - now.x) + Math.abs(goal.y - now.y) < 0.3 && Math.abs(goal.light - now.light) < 0.005
    frame = still ? 0 : requestAnimationFrame(draw)
  }

  const move = (event) => {
    const page = event.target.closest?.('.page')
    const size = page && event.pointerType === 'mouse' ? height(page) : 0
    const box = page?.getBoundingClientRect()
    const inside = size > 0 && event.clientY - box.top < size
    goal.light = inside ? 1 : 0
    if (inside) {
      goal.x = event.clientX - box.left
      goal.y = event.clientY - box.top
      if (!shine?.isConnected) {
        shine = document.createElement('div')
        shine.className = 'shine'
        shine.append(document.createElement('div'))
        shine.firstChild.className = 'shine__light'
        page.append(shine)
        Object.assign(now, goal, { light: 0 })
      }
      shine.style.height = `${size}px`
    }
    if (shine) frame ||= requestAnimationFrame(draw)
  }

  if (matchMedia('(hover: hover) and (prefers-reduced-motion: no-preference)').matches) {
    document.addEventListener('pointermove', move, { passive: true })
    document.documentElement.addEventListener('pointerleave', () => {
      goal.light = 0
      if (shine) frame ||= requestAnimationFrame(draw)
    })
  }
}
