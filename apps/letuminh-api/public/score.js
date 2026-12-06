// Song page: draws the MusicXML score (OpenSheetMusicDisplay) and plays it on a piano (WebAudioFont).
(() => {
  const box = document.getElementById('player')
  const el = document.getElementById('score')
  if (!box || !el || !window.opensheetmusicdisplay) return

  const $ = (id) => document.getElementById(id)
  const playBtn = $('play'), stopBtn = $('stop'), tempo = $('tempo'), bpmOut = $('bpm'), statusEl = $('status'), timeEl = $('time'), prog = $('prog')
  const PIANO_URL = '/assets/vendor/piano-0000_JCLive.js', PIANO_VAR = '_tone_0000_JCLive_sf2_file'
  const fmt = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`

  const osmd = new opensheetmusicdisplay.OpenSheetMusicDisplay(el, {
    backend: 'svg', autoResize: true, drawTitle: false, drawSubtitle: false, drawComposer: false, drawLyricist: false, drawCredits: false,
    drawPartNames: false, followCursor: true, cursorsOptions: [{ type: 0, color: '#c9ad78', alpha: 0.55, follow: true }],
  })

  /** steps[i] = { t: start in whole notes, d: length in whole notes, notes: [{ midi, d }] } */
  let steps = [], total = 0, bpm = 80
  let ctx, player, preset, loadingSound
  let playing = false, index = 0, startedAt = 0, startT = 0, raf = 0

  const secPerWhole = () => (4 * 60) / bpm

  // Walk the cursor once to build a timeline, then put it back at the start.
  function buildTimeline() {
    const c = osmd.cursor
    c.reset()
    const raw = []
    while (!c.Iterator.EndReached) {
      const t = c.Iterator.CurrentEnrolledTimestamp.RealValue
      const notes = []
      let longest = 0
      for (const n of c.NotesUnderCursor()) {
        const len = n.Length.RealValue
        longest = Math.max(longest, len)
        if (n.isRest() || !n.Pitch) continue
        const tie = n.NoteTie
        if (tie && tie.StartNote !== n) continue // continuation of a tied note: already sounding
        const d = tie && tie.Duration ? tie.Duration.RealValue : len
        notes.push({ midi: n.halfTone + 12, d })
      }
      raw.push({ t, notes, longest })
      c.next()
    }
    c.reset()
    steps = raw.map((s, i) => {
      const next = raw[i + 1]
      const d = next && next.t > s.t ? next.t - s.t : s.longest || 0.25
      return { t: s.t, d, notes: s.notes }
    })
    // Repeats can make enrolled time jump; rebuild a strictly increasing clock.
    let t = 0
    for (const s of steps) { s.t = t; t += s.d }
    total = t
  }

  function loadPiano() {
    if (loadingSound) return loadingSound
    loadingSound = new Promise((resolve, reject) => {
      const AC = window.AudioContext || window.webkitAudioContext
      ctx = new AC()
      player = new WebAudioFontPlayer()
      const s = document.createElement('script')
      s.src = PIANO_URL
      s.onload = () => {
        preset = window[PIANO_VAR]
        player.adjustPreset(ctx, preset)
        // adjustPreset decodes the samples asynchronously and waitLoad does not cover that,
        // so notes queued before decoding finish are silently dropped. Wait for every zone's buffer.
        const t0 = performance.now()
        const ready = () => {
          if (preset.zones.every((z) => z.buffer)) resolve()
          else if (performance.now() - t0 > 15000) reject(new Error('Không giải mã được âm thanh piano'))
          else setTimeout(ready, 50)
        }
        player.loader.waitLoad(ready)
      }
      s.onerror = () => reject(new Error('Không tải được âm thanh piano'))
      document.head.appendChild(s)
    })
    return loadingSound
  }

  function schedule(from) {
    const now = ctx.currentTime + 0.08, k = secPerWhole(), t0 = steps[from].t
    for (let i = from; i < steps.length; i++) {
      const s = steps[i]
      for (const n of s.notes) player.queueWaveTable(ctx, ctx.destination, preset, now + (s.t - t0) * k, n.midi, Math.max(0.12, n.d * k * 0.98), 0.5)
    }
    startedAt = now
    startT = t0
  }

  function tick() {
    if (!playing) return
    const t = startT + (ctx.currentTime - startedAt) / secPerWhole()
    while (index < steps.length - 1 && steps[index + 1].t <= t) {
      index++
      osmd.cursor.next()
    }
    prog.style.width = `${Math.min(100, (t / total) * 100)}%`
    timeEl.textContent = `${fmt(Math.max(0, t) * secPerWhole())} / ${fmt(total * secPerWhole())}`
    if (t >= total) return finish()
    raf = requestAnimationFrame(tick)
  }

  async function play() {
    statusEl.textContent = 'Đang tải âm thanh piano…'
    playBtn.disabled = true
    try {
      await loadPiano()
      if (ctx.state === 'suspended') await ctx.resume()
    } catch (e) {
      statusEl.textContent = e.message
      playBtn.disabled = false
      return
    }
    playBtn.disabled = false
    if (index >= steps.length - 1) rewind()
    osmd.cursor.show()
    playing = true
    box.classList.add('on')
    playBtn.setAttribute('aria-label', 'Tạm dừng')
    statusEl.textContent = 'Đang phát'
    schedule(index)
    raf = requestAnimationFrame(tick)
  }

  function pause(label = 'Tạm dừng') {
    playing = false
    cancelAnimationFrame(raf)
    if (player && ctx) player.cancelQueue(ctx)
    box.classList.remove('on')
    playBtn.setAttribute('aria-label', 'Phát')
    statusEl.textContent = label
  }

  function rewind() {
    index = 0
    osmd.cursor.reset()
    prog.style.width = '0'
    timeEl.textContent = `0:00 / ${fmt(total * secPerWhole())}`
  }

  function finish() {
    pause('Hết bài')
    rewind()
  }

  playBtn.onclick = () => (playing ? pause() : play())
  stopBtn.onclick = () => {
    pause('Sẵn sàng')
    rewind()
  }
  tempo.oninput = () => {
    bpm = Number(tempo.value)
    bpmOut.textContent = `♩ = ${bpm}`
    if (playing) {
      if (player) player.cancelQueue(ctx)
      schedule(index)
    } else timeEl.textContent = `${fmt(steps[index] ? steps[index].t * secPerWhole() : 0)} / ${fmt(total * secPerWhole())}`
  }
  document.addEventListener('keydown', (e) => {
    if (e.code === 'Space' && !/INPUT|TEXTAREA|BUTTON/.test(document.activeElement.tagName)) {
      e.preventDefault()
      playBtn.click()
    }
  })

  osmd
    .load(box.dataset.score.startsWith('#') ? document.querySelector(box.dataset.score).textContent : box.dataset.score)
    .then(() => {
      // On narrow screens draw smaller so measures keep room for their lyrics instead of overlapping.
      const fit = () => (osmd.zoom = Math.max(0.55, Math.min(1, el.clientWidth / 820)))
      fit()
      addEventListener('resize', fit)
      osmd.render()
      const start = osmd.Sheet.DefaultStartTempoInBpm
      bpm = start && start > 20 && start < 240 ? Math.round(start) : 80
      tempo.value = bpm
      bpmOut.textContent = `♩ = ${bpm}`
      buildTimeline()
      osmd.cursor.show()
      rewind()
      playBtn.disabled = stopBtn.disabled = false
      statusEl.textContent = matchMedia('(pointer: coarse)').matches ? 'Sẵn sàng — bấm ▶' : 'Sẵn sàng — bấm ▶ hoặc phím cách'
    })
    .catch((e) => {
      console.error(e)
      statusEl.textContent = 'Không mở được bản nhạc'
    })
})()
