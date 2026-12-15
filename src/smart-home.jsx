import { useEffect, useRef, useState } from 'react'
import './smart-home.css'

const API = (import.meta.env.VITE_MYT_API_BASE || 'https://acodes.pro/mytv_backend/api').replace(/\/$/, '')
const key = id => 'mytv_smart_home_' + id
function read(id) {
  try { return JSON.parse(localStorage.getItem(key(id))) || {} } catch { return {} }
}
function write(id, changes) {
  try { localStorage.setItem(key(id), JSON.stringify({ ...read(id), ...changes })) } catch { /* storage unavailable */ }
}

export function SmartSetting({ id }) {
  const [enabled, setEnabled] = useState(() => read(id).enabled !== false)
  return <label className="smart-switch">
    <span><b>Página inicial inteligente</b><small>Recomendações da sua conta e canais mais assistidos neste navegador.</small></span>
    <input type="checkbox" role="switch" checked={enabled} onChange={event => {
      const enabled = event.target.checked
      write(id, { enabled })
      setEnabled(enabled)
    }} />
  </label>
}

// A sessão envia tempo acumulado. Um reenvio não soma o mesmo intervalo.
const pending = new Set()
export function useChannelTime(ref, id, channelId, token) {
  useEffect(() => {
    const video = ref.current
    if (!video || !id || !channelId || !token || read(id).enabled === false) return
    const session = Array.from(crypto.getRandomValues(new Uint32Array(4))).join('-')
    let seconds = 0, sent = 0, last = performance.now()
    function flush() {
      const total = Math.floor(seconds)
      if (total <= sent) return
      sent = total
      const request = fetch(API + '/watch_media_state.php', {
        method: 'POST', keepalive: true,
        headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'channel_time', channel_id: channelId, watch_session: session, watch_seconds: total })
      }).catch(() => {}).finally(() => pending.delete(request))
      pending.add(request)
    }
    function tick() {
      const now = performance.now()
      if (!video.paused && !video.ended && !video.seeking && video.readyState >= 3)
        seconds += Math.min(2, (now - last) / 1000)
      last = now
      if ((!sent && seconds >= 5) || seconds - sent >= 60) flush()
    }
    const timer = setInterval(tick, 1000)
    window.addEventListener('pagehide', flush)
    return () => {
      clearInterval(timer)
      window.removeEventListener('pagehide', flush)
      flush()
    }
  }, [ref, id, channelId, token])
}

const mediaKey = item => item.media_type + ':' + (item.tmdb_id || item.id)
function shuffle(rows) {
  const result = [...new Map(rows.map(row => [mediaKey(row), row])).values()]
  for (let i = result.length - 1; i > 0; --i) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[result[i], result[j]] = [result[j], result[i]]
  }
  return result
}

async function recommendations(token, signal, publish) {
  const response = await fetch(API + '/watch_media_state.php', {
    headers: { Authorization: 'Bearer ' + token }, signal, cache: 'no-store'
  })
  if (!response.ok) return
  const data = await response.json()
  const state = data.state || data
  const valid = row => row.tmdb_id > 0 && ['movie', 'tv'].includes(row.media_type)
  const watched = shuffle((state.progress || []).filter(row => valid(row) && (row.completed_at || row.position_seconds > 0)))
  const pool = shuffle([...watched, ...(state.favorites || []).filter(valid)])
  const excluded = new Set(pool.map(mediaKey))
  const tried = new Set()
  const rows = []
  async function addRow(seeds, because) {
    for (const seed of seeds.filter(item => !tried.has(mediaKey(item))).slice(0, 3)) {
      tried.add(mediaKey(seed))
      try {
        const params = new URLSearchParams({ id: seed.tmdb_id, type: seed.media_type })
        const response = await fetch(API + '/get_media_details.php?' + params, { signal })
        if (!response.ok) continue
        const { item } = await response.json()
        const items = []
        for (const entry of item?.similar_titles || []) {
          const card = { ...entry, media_type: entry.media_type || seed.media_type }
          const identity = mediaKey(card)
          if (!card.id || excluded.has(identity) || !(card.title || card.name)) continue
          excluded.add(identity)
          items.push(card)
          if (items.length === 16) break
        }
        if (!items.length) continue
        const title = item.title || item.name || seed.title
        rows.push({ title: because && title ? 'Porque você assistiu ' + title : 'Você pode gostar', items })
        if (!signal.aborted) publish([...rows])
        return
      } catch (error) { if (signal.aborted) throw error }
    }
  }
  await addRow(watched, true)
  await addRow(pool, false)
}

function Channel({ channel, onPlay }) {
  const [program, setProgram] = useState('')
  useEffect(() => {
    const controller = new AbortController()
    let timer
    async function update() {
      try {
        const response = await fetch(API + '/get_epg.php?channel_id=' + encodeURIComponent(channel.id), { signal: controller.signal })
        const data = response.ok ? await response.json() : null
        setProgram(data?.now?.title || '')
      } catch { setProgram('') }
      if (!controller.signal.aborted) timer = setTimeout(update, 60000)
    }
    update()
    return () => { controller.abort(); clearTimeout(timer) }
  }, [channel.id])
  return <button className="smart-live" onClick={() => onPlay(channel)}>
    {channel.logo && <img src={channel.logo} alt="" />}
    <span><small>AO VIVO</small><b>{channel.name}</b><span>{program || 'Programação indisponível'}</span></span>
  </button>
}

function Rail({ title, children }) {
  const ref = useRef(null)
  useEffect(() => {
    const rail = ref.current
    function move(event) {
      if (event.deltaX || event.ctrlKey || event.shiftKey) return
      if (event.deltaY > 0 ? rail.scrollLeft + rail.clientWidth >= rail.scrollWidth - 1 : rail.scrollLeft <= 0) return
      event.preventDefault()
      rail.scrollLeft += event.deltaY * (event.deltaMode === 1 ? 20 : 1)
    }
    rail.addEventListener('wheel', move, { passive: false })
    return () => rail.removeEventListener('wheel', move)
  }, [])
  return <section className="tizen-row"><h2>{title}</h2>
    <div ref={ref} className="smart-rail" tabIndex={0} aria-label={title}>{children}</div>
  </section>
}

export function SmartRows({ id, token, channels, openMedia, openChannel, teamEvents = [] }) {
  const enabled = read(id).enabled !== false
  const [ranking, setRanking] = useState([])
  useEffect(() => {
    if (!enabled || !token) return
    const controller = new AbortController()
    async function refresh() {
      await Promise.allSettled([...pending])
      const response = await fetch(API + '/watch_media_state.php?ranking=1', {
        headers: { Authorization: 'Bearer ' + token }, signal: controller.signal, cache: 'no-store'
      })
      const data = response.ok && await response.json()
      if (Array.isArray(data?.channel_ranking)) setRanking(data.channel_ranking.slice(0, 5))
    }
    const load = () => refresh().catch(() => {})
    load()
    window.addEventListener('focus', load)
    return () => { controller.abort(); window.removeEventListener('focus', load) }
  }, [enabled, token])
  const [rows, setRows] = useState([])
  useEffect(() => {
    if (!enabled || !token) return
    const controller = new AbortController()
    recommendations(token, controller.signal, setRows).catch(() => {})
    return () => controller.abort()
  }, [enabled, token])
  if (!enabled) return null
  const byId = new Map(channels.map(channel => [Number(channel.id), channel]))
  const ranked = ranking.map(row => byId.get(Number(row.channel_id))).filter(Boolean)
  return <>
    {rows.map(row => <Rail key={row.title} title={row.title}>
      {row.items.map(item => <button className="smart-poster" key={mediaKey(item)} onClick={() => openMedia(item)}>
        <img loading="lazy" src={item.poster_thumb_url || item.poster_url || item.poster_path} alt="" />
        <b>{item.title || item.name}</b>
      </button>)}
    </Rail>)}
    {ranked.length > 0 && <Rail title="Seus canais mais assistidos">
      {ranked.map(channel => <Channel key={channel.id} channel={channel} onPlay={openChannel} />)}
    </Rail>}
    {teamEvents.length > 0 && <Rail title="Seu time do coração">
      {teamEvents.map(event => <button className="smart-live" key={event.id} onClick={event.open}>{event.match} · {event.kickoff}</button>)}
    </Rail>}
  </>
}
