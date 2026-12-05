// Poetry book: one category per page, poems shown one at a time; next/prev turns the paper like a page.
(() => {
  const stage = document.getElementById('stage')
  if (!stage) return
  const leaves = [...stage.querySelectorAll('.leaf')]
  const links = [...document.querySelectorAll('.toc a')]
  const $ = (id) => document.getElementById(id)
  const prevBtn = $('prev'), nextBtn = $('next'), pageNo = $('pageNo')
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches
  const DURATION = 900
  const baseTitle = document.title
  let cur = -1, busy = false

  const indexOf = (hash) => {
    const slug = decodeURIComponent((hash || '').replace(/^#/, ''))
    const i = leaves.findIndex((l) => l.id === slug)
    return i < 0 ? 0 : i
  }

  function label(i) {
    const p = leaves[i - 1], n = leaves[i + 1]
    prevBtn.disabled = !p
    nextBtn.disabled = !n
    $('prevT').textContent = p ? p.querySelector('h2').textContent : ''
    $('nextT').textContent = n ? n.querySelector('h2').textContent : ''
    pageNo.textContent = `${i + 1} / ${leaves.length}`
    links.forEach((a, k) => (k === i ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current')))
    const a = links[i]
    if (a) {
      const box = a.closest('ol')
      if (box && (a.offsetTop < box.scrollTop || a.offsetTop > box.scrollTop + box.clientHeight - 40)) box.scrollTop = a.offsetTop - box.clientHeight / 3
    }
    document.title = `${leaves[i].querySelector('h2').textContent} — ${baseTitle}`
  }

  // A loose sheet (copy of a page) that rotates around the spine on the left.
  function sheet(from) {
    const s = from.cloneNode(true)
    s.removeAttribute('id')
    s.classList.add('on', 'flip')
    s.setAttribute('aria-hidden', 'true')
    s.insertAdjacentHTML('beforeend', '<i class="shade"></i>')
    stage.appendChild(s)
    return s
  }

  function show(i, animate = true) {
    if (i === cur || i < 0 || i >= leaves.length || busy) return
    const old = leaves[cur]
    const dir = i > cur ? 1 : -1
    if (!old || !animate || reduce) {
      if (old) old.classList.remove('on')
      leaves[i].classList.add('on')
      cur = i
      label(i)
      return
    }
    busy = true
    const h0 = stage.offsetHeight
    let s
    if (dir > 0) {
      // Next: the old page lifts off and turns over, revealing the new one underneath.
      s = sheet(old)
      old.classList.remove('on')
      leaves[i].classList.add('on')
    } else {
      // Previous: the earlier page turns back over the current one.
      s = sheet(leaves[i])
    }
    stage.style.height = `${h0}px`
    requestAnimationFrame(() => (stage.style.height = `${dir > 0 ? leaves[i].offsetHeight : s.offsetHeight}px`))
    const turned = 'perspective(2200px) rotateY(-112deg) skewY(-1.5deg)'
    const flat = 'perspective(2200px) rotateY(0deg)'
    const frames = dir > 0
      ? [{ transform: flat, opacity: 1 }, { transform: 'perspective(2200px) rotateY(-60deg)', opacity: 1, offset: 0.55 }, { transform: turned, opacity: 0 }]
      : [{ transform: turned, opacity: 0 }, { transform: 'perspective(2200px) rotateY(-60deg)', opacity: 1, offset: 0.45 }, { transform: flat, opacity: 1 }]
    const shade = s.querySelector('.shade')
    shade.animate(dir > 0 ? [{ opacity: 0 }, { opacity: 0.55 }] : [{ opacity: 0.55 }, { opacity: 0 }], { duration: DURATION, easing: 'ease-in-out', fill: 'forwards' })
    const anim = s.animate(frames, { duration: DURATION, easing: 'cubic-bezier(.45,.05,.3,1)', fill: 'forwards' })
    cur = i
    label(i)
    anim.onfinish = () => {
      if (dir < 0) {
        old.classList.remove('on')
        leaves[i].classList.add('on')
      }
      s.remove()
      stage.style.height = ''
      busy = false
    }
    const top = stage.getBoundingClientRect().top
    if (top < 70) window.scrollBy({ top: top - 90, behavior: 'smooth' })
  }

  function go(i) {
    if (i < 0 || i >= leaves.length || busy) return
    history.replaceState(null, '', `#${leaves[i].id}`)
    show(i)
  }

  prevBtn.onclick = () => go(cur - 1)
  nextBtn.onclick = () => go(cur + 1)
  links.forEach((a, k) =>
    a.addEventListener('click', (e) => {
      e.preventDefault()
      go(k)
      const d = a.closest('details')
      if (d && matchMedia('(max-width:900px)').matches) d.open = false
    }),
  )
  addEventListener('hashchange', () => show(indexOf(location.hash)))
  document.addEventListener('keydown', (e) => {
    if (/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)) return
    if (e.key === 'ArrowRight') go(cur + 1)
    if (e.key === 'ArrowLeft') go(cur - 1)
  })
  let x0 = null
  stage.addEventListener('touchstart', (e) => (x0 = e.touches[0].clientX), { passive: true })
  stage.addEventListener('touchend', (e) => {
    if (x0 === null) return
    const dx = e.changedTouches[0].clientX - x0
    x0 = null
    if (Math.abs(dx) > 60) go(cur + (dx < 0 ? 1 : -1))
  })

  document.documentElement.classList.add('book-on')
  show(indexOf(location.hash), false)
  if (location.hash) setTimeout(() => document.getElementById('book').scrollIntoView({ block: 'start' }), 0)
})()
