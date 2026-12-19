import { useChannelTime } from './smart-home.jsx'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import Hls from 'hls.js'

const API = (import.meta.env.VITE_MYT_API_BASE || 'https://acodes.pro/mytv_backend/api').replace(/\/$/, '')
const nav = [['search', 'Buscar'], ['home', 'Início'], ['favorite', 'Favoritos'], ['sport', 'Esportes'], ['live', 'TV ao vivo'], ['movie', 'Filmes'], ['series', 'Séries'], ['settings', 'Configurações']]
const cacheBustedUrl = (url, version) => !url ? '' : `${url}${url.includes('?') ? '&' : '?'}v=${encodeURIComponent(version || Date.now())}`
const BRAND_LOGO_STORAGE_KEY = 'mytv_watch_brand_logo'
const BRAND_LOGO_FALLBACK = 'https://mytvapp.com.br/assets/mytv-logo.png'
export function BrandLogo() {
  const [src, setSrc] = useState(() => sessionStorage.getItem(BRAND_LOGO_STORAGE_KEY) || BRAND_LOGO_FALLBACK)
  useEffect(() => {
    const sync = event => { const next = event?.detail?.src || sessionStorage.getItem(BRAND_LOGO_STORAGE_KEY); if (next) setSrc(next) }
    window.addEventListener('mytv-branding-ready', sync)
    return () => window.removeEventListener('mytv-branding-ready', sync)
  }, [])
  return <img src={src} alt="MyTV" />
}
function Icon({ name }) { const glyph = { search: "fa-magnifying-glass", home: "fa-house", favorite: "fa-heart", sport: "fa-futbol", live: "fa-tv", movie: "fa-film", series: "fa-calendar-days", settings: "fa-gear", logout: "fa-right-from-bracket" }[name] || "fa-circle"; return <i className={`fa-solid ${glyph} menu-icon`} aria-hidden="true" /> }
export function PlayIcon({ className = '' }) { return <svg className={`play-icon ${className}`.trim()} viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M8 5.1v13.8c0 .8.9 1.3 1.6.8l10-6.9a1 1 0 0 0 0-1.6l-10-6.9A1 1 0 0 0 8 5.1Z" fill="currentColor" /></svg> }
function FullscreenIcon() { return <svg className="fullscreen-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M4 9V5h4M20 9V5h-4M4 15v4h4M20 15v4h-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg> }
async function requestPlayerFullscreen(video) {
  const container = video?.closest('.watch-player')
  try {
    if (document.fullscreenElement) { await document.exitFullscreen?.(); return }
    if (typeof video?.webkitEnterFullscreen === 'function') { video.webkitEnterFullscreen(); return }
    if (typeof container?.requestFullscreen === 'function') { await container.requestFullscreen(); return }
    if (typeof video?.requestFullscreen === 'function') await video.requestFullscreen()
  } catch {}
}
export { Icon, Heart }
const clean = value => String(value || '').trim()
const Heart = ({ filled = false }) => <svg className="favorite-icon" viewBox="0 0 24 24" aria-hidden="true"><path fill={filled ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="1.8" d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8L12 21l8.9-8.6a5.5 5.5 0 0 0-.1-7.8z" /></svg>
const Pencil = () => <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m4 16.7-.8 4.1 4.1-.8L19 8.3l-3.3-3.3L4 16.7Zm13-13 3.3 3.3 1-1a2.35 2.35 0 0 0-3.3-3.3l-1 1Z" fill="currentColor" /></svg>
const searchKey = value => clean(value).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/&/g,' e ').replace(/[^\p{L}\p{N}]+/gu,' ').trim()
const compactKey = value => searchKey(value).replace(/ /g, '')
const rank = (query, value) => { const text = searchKey(value); const needle = searchKey(query); if (!needle) return 9; if (text === needle) return 0; if (text.startsWith(needle)) return 1; return text.includes(needle) || compactKey(text).includes(compactKey(needle)) ? 2 : 99 }

export function MobileNav({ section, setSection }) {
  const [moreOpen, setMoreOpen] = useState(false); const moreActive = ['live', 'movie', 'series', 'settings'].includes(section); const go = key => { setMoreOpen(false); setSection(key) }
  return <nav className="mobile-bottom-nav" aria-label="Navegação principal"><button className={section === 'search' ? 'active' : ''} onClick={() => go('search')}><Icon name="search" /><b>Buscar</b></button><button className={section === 'favorite' ? 'active' : ''} onClick={() => go('favorite')}><Icon name="favorite" /><b>Favoritos</b></button><button className={section === 'home' ? 'active home' : 'home'} onClick={() => go('home')}><Icon name="home" /><b>Início</b></button><button className={section === 'sport' ? 'active' : ''} onClick={() => go('sport')}><Icon name="sport" /><b>Esportes</b></button><button className={moreActive || moreOpen ? 'active' : ''} onClick={() => setMoreOpen(value => !value)} aria-expanded={moreOpen}><span className="more-icon" aria-hidden="true">•••</span><b>Outros</b></button>{moreOpen && <div className="mobile-more-menu"><button onClick={() => go('movie')}><Icon name="movie" />Filmes</button><button onClick={() => go('series')}><Icon name="series" />Séries</button><button onClick={() => go('live')}><Icon name="live" />TV ao vivo</button><button onClick={() => go('settings')}><Icon name="settings" />Configurações</button></div>}</nav>
}

export function TizenShell({ account, section, setSection, logout, children, backdrop = '' }) {
  return <main className={`tizen-shell watch-unified${backdrop ? ' media-shell' : ''}`}><div className="tizen-backdrop" style={backdrop ? { backgroundImage: `url(${backdrop})` } : undefined} /><div className="tizen-shade" /><aside className="tizen-sidebar"><a className="tizen-brand" href="https://mytvapp.com.br"><BrandLogo /></a>{nav.map(([key, label]) => <button key={key} className={section === key ? 'active' : ''} onClick={() => setSection(key)}><Icon name={key} /><b>{label}</b></button>)}<button className="tizen-exit" onClick={logout}><Icon name="logout" /><b>Sair</b></button></aside><MobileNav section={section} setSection={setSection} /><section className="tizen-content workspace-content"><header className="workspace-head"><div><p>MYTV WATCH</p><h1>{({ search: 'Buscar', favorite: 'Favoritos', sport: 'Esportes', live: 'TV ao vivo', movie: 'Filmes', kids: 'Espaço Kids', series: 'Séries', settings: 'Configurações' })[section] || ''}</h1></div><div><b>Olá, {account?.name?.split(' ')[0] || 'cliente'}</b><small>Sua conta está ativa</small></div></header>{children}</section></main>
}

const isHlsStream = source => Boolean(source?.is_hls || /\.(?:m3u8|m3u|txt)(?:$|[?#])/i.test(String(source?.url || '')))
const browserSafeHeaders = source => Object.fromEntries(Object.entries(source?.headers || {}).filter(([name]) => !['user-agent', 'referer', 'origin', 'host'].includes(name.toLowerCase())))

function attachMyTVPlayer(video, source, live, onReady, onFatalError, onBytes, startPosition = 0) {
    let hls
    let cleaned = false
    let recoveredMediaError = false
    let failed = false
    const fail = detail => {
      if (cleaned || failed) return
      failed = true
      onFatalError(detail)
    }
    const done = () => {
      if (cleaned || failed) return
      const play = () => {
        if (cleaned || failed) return
        video.play().catch(error => {
          if (!['NotAllowedError', 'AbortError'].includes(error.name)) fail(error.name)
        })
      }
      if (live) { onReady(); play() }
      else onReady(play)
    }
    video.addEventListener('loadedmetadata', done, { once: true })
    const nativeError = () => fail({ type: 'native-video-error', mediaError: video.error?.code })
    const hlsSource = isHlsStream(source) || (live && source.is_hls !== false && !/\.(mp4|webm)(?:$|[?#])/i.test(source.url))

    const useNative = source.directFrost && video.canPlayType('application/vnd.apple.mpegurl')
    if (hlsSource && !useNative && Hls.isSupported()) {
      hls = new Hls({
        enableWorker: true,
        ...(!live && startPosition > 0 ? { startPosition } : {}),
        lowLatencyMode: live,
        backBufferLength: 30,
        maxBufferLength: 30,
        maxMaxBufferLength: 60,
        maxBufferHole: .5,
        nudgeOffset: .1,
        capLevelToPlayerSize: true,
        xhrSetup: xhr => {
          if (!source.proxy_url && !/stream[-_]proxy\.php/i.test(source.url)) Object.entries(browserSafeHeaders(source)).forEach(([name, value]) => xhr.setRequestHeader(name, value))
        },
      })
      hls.loadSource(source.url)
      hls.attachMedia(video)
      hls.on(Hls.Events.FRAG_LOADED, (_, data) => onBytes?.(Math.round((data.stats?.loaded || 0) / 1024)))
      hls.on(Hls.Events.ERROR, (_, data) => {
        if (!data.fatal) return
        if (data.type === Hls.ErrorTypes.MEDIA_ERROR && !recoveredMediaError) {
          recoveredMediaError = true
          hls.recoverMediaError()
          return
        }
        fail({ type: data.type, details: data.details, http: data.response?.code })
      })
    } else if (!hlsSource || video.canPlayType('application/vnd.apple.mpegurl')) {
      video.src = source.url
      video.onerror = nativeError
    } else fail({ type: 'hls-not-supported' })

    return () => {
      cleaned = true
      hls?.destroy()
      video.pause()
      video.removeAttribute('src')
      video.load()
      video.removeEventListener('loadedmetadata', done)
      video.onerror = null
    }
}

function ReportButton({ token, title, kind, source, channel, overlay = false }) {
  const dialog = useRef(null)
  const snapshot = useRef(null)
  const [reason, setReason] = useState('')
  const [status, setStatus] = useState('')
  const [busy, setBusy] = useState(false)
  const [sent, setSent] = useState(false)
  function open() {
    snapshot.current = { title, kind, channel_id: channel?.id, stream_id: source?.id,
      source_name: source?.name || source?.label || source?.quality || channel?.name || '',
      source_url: source?.url || source?.source_url || '',
      device: (navigator.userAgentData?.platform || navigator.platform || '') + ' · ' + navigator.userAgent }
    setReason(''); setSent(false); setStatus('')
    dialog.current.showModal()
  }
  async function send() {
    if (busy || sent || !reason) return
    setBusy(true)
    try {
      const response = await fetch(API + '/playback_report.php', {
        method: 'POST', headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...snapshot.current, reason })
      })
      const result = await response.json()
      if (!response.ok || !result.success) throw new Error(result.message || 'Falha ao enviar o reporte.')
      setSent(true)
      setStatus('Reporte #' + result.report_id + ' enviado. Obrigado!')
    } catch { setStatus('Não conseguimos enviar o reporte. Confira sua conexão e tente novamente.') }
    finally { setBusy(false) }
  }
  const buttonStyle = { border: '1px solid #ffffff45', borderRadius: 8, background: '#0a1423eb', padding: '9px 13px', color: 'white', cursor: 'pointer' }
  return <>
    <button type="button" style={{ ...buttonStyle, ...(overlay ? { position:'absolute', top:12, left:12, zIndex:5, fontSize:12 } : {}) }} onClick={open}>Reportar problema</button>
    <dialog className="playback-report" ref={dialog} onCancel={event => { if (busy) event.preventDefault() }} style={{ margin:'auto', width:'min(400px,90vw)', color:'white', background:'#0a1423', border:'1px solid #36465a', borderRadius:18, padding:24, textAlign:'left', pointerEvents:'auto' }}>
      <h3>Reportar problema</h3>
      <p style={{ color:'#b9cbd7', marginBlock:12 }}>{snapshot.current?.title || title}</p>
      {!sent && ['Vídeo','Áudio','Não funciona'].map(value => <label key={value} style={{display:'flex',gap:12,padding:12,cursor:'pointer'}}>
        <input type="radio" name="reason" disabled={busy} checked={value===reason} onChange={() => setReason(value)} />{value}
      </label>)}
      <p role="status">{status}</p>
      <div style={{display:'flex',gap:10,marginTop:18,flexWrap:'wrap'}}>
        <button type="button" style={buttonStyle} disabled={busy} onClick={() => dialog.current.close()}>{sent ? 'Fechar' : 'Cancelar'}</button>
        {!sent && <button type="button" style={{...buttonStyle,background:'#38d8fc',color:'#041221',opacity:reason?1:.5}} disabled={!reason || busy} onClick={send}>{busy?'Enviando…':'Enviar reporte'}</button>}
      </div>
    </dialog>
  </>
}

async function priority(token, content, source = '', failed = false, provider = '') {
  if (!token) return ''
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), source ? 2000 : 350)
  try {
    const res = await fetch(API + '/source_priority', {
      method: 'POST', signal: controller.signal,
      headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
      body: JSON.stringify({ content, source, ...(provider && content.startsWith("series:") ? {provider} : {}), ...(failed ? {failed:'1'} : {}) })
    })
    return !source && res.ok ? await res.json() : ''
  } catch { return '' }
  finally { clearTimeout(timer) }
}

async function identifyVod(entry) {
  if (!globalThis.crypto?.subtle) return entry
  const path = (entry.url || '').split(/[?#]/)[0]
  const key = JSON.stringify([entry.name, entry.title, path])
  const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(key))
  return { ...entry, priorityId: Array.from(new Uint8Array(hash), b => b.toString(16).padStart(2, '0')).join('') }
}

function prefer(list, hints) {
  if (!hints) return list
  const blocked = new Set(hints.blocked?.split(',') || [])
  const rank = s => {
    if (blocked.has(s.priorityId)) return 5
    const matched = hints.provider && hints.provider === s.provider_id
    return (matched ? 0 : 2) + (hints.source && s.priorityId === hints.source ? 0 : 1)
  }
  return [...list].sort((a,b) => rank(a) - rank(b))
}

function firstFrame(video, confirm) {
  let disposed = false, handle
  const frame = () => {
    if (disposed || video.error || !video.videoWidth || video.readyState < 2) return
    stop()
    confirm()
  }
  const fallback = () => {
    const quality = video.getVideoPlaybackQuality?.()
    if (!video.paused && video.currentTime > 0 &&
        (quality?.totalVideoFrames > quality?.droppedVideoFrames || video.webkitDecodedFrameCount > 0)) frame()
  }
  function stop() {
    disposed = true
    video.removeEventListener('timeupdate', fallback)
    if (handle != null) video.cancelVideoFrameCallback?.(handle)
  }
  if (video.requestVideoFrameCallback) handle = video.requestVideoFrameCallback(frame)
  else video.addEventListener('timeupdate', fallback)
  return stop
}

export function StreamVideo({ channel, token, onAmbientChange, accountId, eventTitle }) {
  const ref = useRef(null); const canvasRef = useRef(null); const [state, setState] = useState('Preparando transmissão…'); const [kilobytes, setKilobytes] = useState(0); const [failed, setFailed] = useState(false); const [ambient, setAmbient] = useState('transparent')
  useChannelTime(ref, accountId, channel?.id, token)
  const [current, setCurrent] = useState(null)
  useEffect(() => {
    const video = ref.current
    if (!video || !channel) return
    const content = 'live:' + channel.id
    const candidates = (channel.streams || [])
      .filter(s => s.needs_resolution || (s.url && s.is_working !== false))
      .map(s => ({ ...s, priorityId: String(s.id) }))
      .sort((a,b) => (a.availability_rank || 0) - (b.availability_rank || 0) || (a.effective_priority || 0) - (b.effective_priority || 0))
    let closed = false, detach, cancelFrame, watchdog, request
    setCurrent(null); setFailed(false); setKilobytes(0); setState('Preparando transmissão…')
    setAmbient('transparent'); onAmbientChange?.('transparent')
    const clear = () => {
      clearTimeout(watchdog)
      cancelFrame?.()
      detach?.()
      detach = null
      request?.abort()
    }
    async function start() {
      const queue = candidates.length > 1 ? prefer(candidates, await priority(token, content)) : candidates
      async function attempt() {
        if (closed) return
        clear()
        let source = queue.shift()
        if (!source) {
          setState('Canal temporariamente indisponível.')
          setFailed(true)
          return
        }
        setCurrent(source)
        setState('Preparando transmissão…')
        if (source.needs_resolution) {
          request = new AbortController()
          const timer = setTimeout(() => request.abort(), 12000)
          try {
            const res = await fetch(API + '/resolve_stream.php', {
              method: 'POST', signal: request.signal,
              headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token },
              body: JSON.stringify({ stream_id: source.id })
            })
            const data = res.ok && await res.json()
            if (closed) return
            const url = data?.proxy_url || data?.url
            if (!data?.ok || !url) return attempt()
            source = { ...source, url, headers: data.headers || {}, needs_resolution: false }
            setCurrent(source)
          } catch { return attempt() }
          finally { clearTimeout(timer) }
        }
        let failed = false
        const next = () => {
          if (failed || closed) return
          failed = true
          if (!closed && source.priorityId && globalThis.navigator?.onLine !== false) priority(token, content, source.priorityId, true)
          Promise.resolve().then(attempt)
        }
        detach = attachMyTVPlayer(video, source, true, () => setState(''), next, amount => setKilobytes(n => n + amount))
        cancelFrame = firstFrame(video, () => {
          clearTimeout(watchdog)
          if (!closed && !failed && source.id != null) priority(token, content, source.priorityId)
        })
        watchdog = setTimeout(() => {
          if (video.readyState < 2 || (!video.paused && (!video.videoWidth || video.requestVideoFrameCallback))) next()
        }, 15000)
      }
      await attempt()
    }
    start()
    return () => { closed = true; clear() }
  }, [channel?.id, token, channel?.streams?.length])









  useEffect(() => { const video = ref.current; const canvas = canvasRef.current; const context = canvas?.getContext('2d', { willReadFrequently: true }); if (!video || !canvas || !context) return undefined; let frame = 0; let last = 0; const sample = now => { if (now - last > 700 && video.readyState >= 2 && video.videoWidth > 0) { last = now; try { canvas.width = 16; canvas.height = 10; context.drawImage(video, 0, 0, canvas.width, canvas.height); const pixels = context.getImageData(0, 0, canvas.width, canvas.height).data; let r = 0; let g = 0; let b = 0; let count = 0; for (let offset = 0; offset < pixels.length; offset += 16) { r += pixels[offset]; g += pixels[offset + 1]; b += pixels[offset + 2]; count += 1 } const color = `rgb(${Math.max(24, Math.round(r / count))}, ${Math.max(24, Math.round(g / count))}, ${Math.max(24, Math.round(b / count))})`; setAmbient(color); onAmbientChange?.(color) } catch {} } frame = requestAnimationFrame(sample) }; frame = requestAnimationFrame(sample); return () => cancelAnimationFrame(frame) }, [channel?.id, onAmbientChange])
  return <div className="watch-player" style={{ '--video-ambient': ambient }}><canvas ref={canvasRef} className="ambient-sampler" aria-hidden="true" /><video ref={ref} controls playsInline />{!failed && <ReportButton token={token} title={eventTitle || channel.name} kind={eventTitle ? 'Esporte' : 'TV ao vivo'} channel={channel} source={current} overlay />}<button type="button" className="player-fullscreen" onClick={() => requestPlayerFullscreen(ref.current)} aria-label="Tela cheia" title="Tela cheia"><FullscreenIcon /></button>{state && <div className="watch-player-state">{failed ? <div className="player-failure"><strong>⚠</strong><h3>{state}</h3><p>Todas as fontes disponíveis foram testadas.</p><ReportButton token={token} title={eventTitle || channel.name} kind={eventTitle ? 'Esporte' : 'TV ao vivo'} channel={channel} source={current} /></div> : <div className="player-spinner" aria-label="Carregando transmissão" />}</div>}</div>
}

const sourceId = source => Number(source?.id || 0)

function Epg({ channel }) {
  const [epg, setEpg] = useState(null)
  useEffect(() => { if (!channel?.id) return; const controller = new AbortController(); fetch(`${API}/get_epg.php?channel_id=${encodeURIComponent(channel.id)}`, { signal: controller.signal }).then(response => response.ok ? response.json() : null).then(setEpg).catch(() => {}); return () => controller.abort() }, [channel?.id])
  const now = epg?.now; const start = now?.start_time ? new Date(String(now.start_time).replace(' ', 'T')) : null; const end = now?.end_time ? new Date(String(now.end_time).replace(' ', 'T')) : null; const progress = start && end ? Math.max(0, Math.min(100, ((Date.now() - start) / (end - start)) * 100)) : 0; const time = date => date?.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })
  return <section className="watch-epg"><p>PROGRAMAÇÃO</p><h2>{now?.title || 'Programação não identificada'}</h2><span>Ao vivo agora</span>{start && end && <div className="epg-progress"><div><i style={{ width: `${progress}%` }} /></div><small>{time(start)}</small><small>{time(end)}</small></div>}<div>{epg?.next?.slice(0, 3).map(item => <small key={`${item.start_time}-${item.title}`}>Depois · {item.title}</small>) || <small>Próxima programação indisponível</small>}</div></section>
}

function SportsDetails({ fixtureId, match }) {
  const [lineups, setLineups] = useState([]); const [statistics, setStatistics] = useState([])
  const footballFixture = /^\\d+$/.test(String(fixtureId || ''))
  useEffect(() => { if (!footballFixture) return; const controller = new AbortController(); const load = section => fetch(`${API}/get_sports_details.php?fixture_id=${encodeURIComponent(fixtureId)}&section=${section}`, { signal: controller.signal }).then(response => response.ok ? response.json() : null).catch(() => null); Promise.all([load('lineups'), load('statistics')]).then(([lineupResult, statsResult]) => { setLineups(lineupResult?.data?.lineups || []); setStatistics(statsResult?.data?.teams || []) }); return () => controller.abort() }, [fixtureId, footballFixture])
  if (!footballFixture) return null
  const normalizeTeam = value => String(value || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()
  const teamName = team => team?.teamName || team?.team?.name || team?.name || ''
  const logo = team => {
    const name = normalizeTeam(teamName(team))
    const home = normalizeTeam(match?.homeTeam)
    const away = normalizeTeam(match?.awayTeam)
    return team?.teamLogo || team?.team_logo || team?.team?.logo || team?.logo ||
      (name && name === home ? match?.homeBadgeUrl : '') ||
      (name && name === away ? match?.awayBadgeUrl : '')
  }
  const teamHeader = (team, formation = '') => { const badge = logo(team); return <header className="sports-team-header">{badge ? <img src={badge} alt="" /> : null}<b>{teamName(team)}</b>{formation ? <small>{formation}</small> : null}</header> }
  return <section className="sports-details">
    <h3>Escalações e estatísticas</h3>
    {lineups.length ? <div className="lineup-columns">{lineups.slice(0, 2).map(team => <article key={team.teamId || team.teamName}>{teamHeader(team, team.formation || 'Escalação')}<div>{(team.startXI || []).map(player => <span key={`${player.number}-${player.name}`}><i>{player.number || '•'}</i>{player.name}<small>{player.position}</small></span>)}</div></article>)}</div> : <p>Escalações ainda não disponíveis.</p>}
    {statistics.length ? <div className="match-statistics">{statistics.slice(0, 2).map(team => <article key={team.teamId || team.teamName}>{teamHeader(team)}{Object.entries(team.values || {}).slice(0, 6).map(([key, value]) => <span key={key}><small>{key.replace(/([A-Z])/g, ' $1')}</small>{value}</span>)}</article>)}</div> : null}
  </section>
}

function ChannelList({ channels, category, setCategory, categories, selected, select }) {
  const visible = channels.filter(channel => category === 'Todos' || (channel.categories || []).includes(category))
  return <aside className="watch-channel-list"><div className="watch-category-tabs">{categories.map(item => <button key={item} onClick={() => setCategory(item)} className={item === category ? 'active' : ''}>{item}</button>)}</div><div className="watch-channel-scroll">{visible.map(channel => <button key={channel.id} onClick={() => select(channel)} className={String(selected?.id) === String(channel.id) ? 'selected' : ''}>{channel.logo ? <img src={channel.logo} alt="" /> : <i>{channel.name.slice(0, 2)}</i>}<span><b>{channel.name}</b><small>{channel.category || channel.categories?.[0] || 'Canal ao vivo'}</small></span><em>●</em></button>)}</div></aside>
}

export function LiveWorkspace({ account, token, logout, channels, categories, category, setCategory, selected, select, section, setSection, toggleFavorite, favorites }) {
  const active = selected || channels[0]; const [ambient, setAmbient] = useState('rgb(42, 207, 240)'); const receiveAmbient = useCallback(color => setAmbient(color), [])
  const favored = favorites?.some(item => String(item.id) === String(active?.id))
  return <TizenShell account={account} section={section} setSection={setSection} logout={logout}>{active ? <section className="live-workspace live-ambient" style={{ '--video-ambient': ambient }}><div className="live-stage"><StreamVideo accountId={account.id} channel={active} token={token} onAmbientChange={receiveAmbient} /><div className="live-title"><span>● AO VIVO</span>{active.logo && <img src={active.logo} alt="" />}<h2>{active.name}</h2><button className={favored ? 'live-favorite active' : 'live-favorite'} onClick={() => toggleFavorite(active)} aria-label="Favoritar canal"><Heart filled={favored} /><b>{favored ? 'Favoritado' : 'Favoritar'}</b></button></div><Epg channel={active} /></div><ChannelList channels={channels} categories={categories} category={category} setCategory={setCategory} selected={active} select={select} /></section> : <div className="workspace-empty">Carregando canais…</div>}</TizenShell>
}

const sportsDateLabel = value => {
  const date = /^\d{4}-\d{2}-\d{2}$/.test(String(value || '')) ? new Date(`${value}T12:00:00`) : null
  if (!date || Number.isNaN(date.getTime())) return ''
  const label = new Intl.DateTimeFormat('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' }).format(date)
  return label.charAt(0).toUpperCase() + label.slice(1)
}
function SportCategoryIcon({ category }) {
  const key = String(category || '').toLocaleLowerCase('pt-BR')
  const shared = { viewBox: '0 0 24 24', width: 16, height: 16, fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true }
  if (key === 'todos') return <svg {...shared}><rect x="4" y="4" width="3" height="3" fill="currentColor" stroke="none"/><rect x="10.5" y="4" width="3" height="3" fill="currentColor" stroke="none"/><rect x="17" y="4" width="3" height="3" fill="currentColor" stroke="none"/><rect x="4" y="10.5" width="3" height="3" fill="currentColor" stroke="none"/><rect x="10.5" y="10.5" width="3" height="3" fill="currentColor" stroke="none"/><rect x="17" y="10.5" width="3" height="3" fill="currentColor" stroke="none"/><rect x="4" y="17" width="3" height="3" fill="currentColor" stroke="none"/><rect x="10.5" y="17" width="3" height="3" fill="currentColor" stroke="none"/><rect x="17" y="17" width="3" height="3" fill="currentColor" stroke="none"/></svg>
  if (key === 'outros') return <svg {...shared}><circle cx="5" cy="12" r="1.25" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="1.25" fill="currentColor" stroke="none"/><circle cx="19" cy="12" r="1.25" fill="currentColor" stroke="none"/></svg>
  if (key.includes('basquete')) return <svg {...shared}><circle cx="12" cy="12" r="8"/><path d="M4.5 8.5c4 0 7.5 3.5 7.5 7.5M19.5 8.5c-4 0-7.5 3.5-7.5 7.5M12 4c0 4.5-3 7-7.5 8M12 20c0-4.5 3-7 7.5-8"/></svg>
  if (key.includes('americano')) return <svg {...shared}><path d="M6.2 17.8c-2.9-2.9-2.2-7.8 1.6-10.2 2.4-1.5 5.7-1.5 8.1 0 3.8 2.4 4.5 7.3 1.6 10.2-2.9 2.9-8.4 2.9-11.3 0Z"/><path d="m9 9 6 6M12 8l4 4M8 12l4 4"/></svg>
  if (key.includes('hóquei') || key.includes('hoquei')) return <svg {...shared}><path d="M7 4v8.5c0 4 2.5 6.5 6 6.5 2.4 0 4.2-1.1 5-3"/><path d="M16 18h4M5 4h4"/></svg>
  return <svg {...shared}><circle cx="12" cy="12" r="8"/><path d="m7 7 3 2-1 3 3 2 3-2-1-3 3-2M12 4v4M4 12h4M20 12h-4M12 20v-4"/></svg>
}

export function SportsWorkspace({ account, token, logout, sports, channels, section, setSection, initialMatch = null }) {
  const [selected, setSelected] = useState(() => { if (!initialMatch) return null; const channelId = initialMatch.broadcastChannelId || initialMatch.broadcast_channel_id || initialMatch.channelId; const name = String(initialMatch.broadcastChannel || initialMatch.broadcast_channel || '').toLowerCase(); return { match: initialMatch, channel: channels.find(item => String(item.id) === String(channelId)) || channels.find(item => name && item.name.toLowerCase().includes(name)) } })
  const [sport, setSport] = useState('Todos')
  const [ambient, setAmbient] = useState('transparent')
  const receiveAmbient = useCallback(color => setAmbient(color), [])
  const categoryOf = item => item.sportCategory || item.sport || 'Outros'
  const categories = useMemo(() => {
    const values = [...new Set(sports.map(categoryOf).filter(Boolean))]
      .filter(value => String(value).toLocaleLowerCase('pt-BR') !== 'outros')
      .sort((a, b) => String(a).localeCompare(String(b), 'pt-BR'))
    return ['Todos', ...values, 'Outros']
  }, [sports])
  const filtered = useMemo(() => sports.filter(item => sport === 'Todos' || categoryOf(item) === sport), [sports, sport])
  const matchTime = item => Date.parse(`${item.dateStr || '9999-12-31'}T${item.timeStr || '23:59'}:00`) || Number.MAX_SAFE_INTEGER
  const datePriority = item => {
    const today = new Date(); today.setHours(0, 0, 0, 0)
    const date = /^\d{4}-\d{2}-\d{2}$/.test(String(item.dateStr || '')) ? new Date(`${item.dateStr}T00:00:00`) : null
    if (!date) return 3
    if (date.getTime() === today.getTime()) return 0
    return date > today ? 1 : 2
  }
  const groups = useMemo(() => {
    const grouped = filtered.reduce((all, item) => {
      const key = item.leagueName || item.league || item.competitionName || categoryOf(item) || 'Outros eventos'
      ;(all[key] ||= []).push(item)
      return all
    }, {})
    Object.values(grouped).forEach(items => items.sort((a, b) => datePriority(a) - datePriority(b) || matchTime(a) - matchTime(b)))
    return grouped
  }, [filtered])
  const choose = async match => {
    const preferredId = match.broadcastChannelId || match.broadcast_channel_id || match.channelId
    const name = String(match.broadcastChannel || match.broadcast_channel || '').toLowerCase()
    const options = Array.isArray(match.broadcastOptions) ? match.broadcastOptions : []
    const channelIds = [...new Set([preferredId, ...options.map(option => option?.channelId)].map(Number).filter(Boolean))]
    const listed = channels.find(item => channelIds.includes(Number(item.id))) || channels.find(item => name && item.name.toLowerCase().includes(name))
    if (listed) { setSelected({ match, channel: listed, loading: false }); return }
    // Eventos podem ter mais de um fornecedor. Se o preferido expirou entre
    // a montagem do card e o clique, percorremos todas as opções ativas.
    setSelected({ match, channel: null, loading: channelIds.length > 0 })
    try {
      let channel = null
      for (const channelId of channelIds) {
        const response = await fetch(`${API}/live_tv.php?channel_id=${encodeURIComponent(channelId)}`, { headers: { Authorization: `Bearer ${token}` } })
        const data = response.ok ? await response.json() : null
        channel = data?.channels?.[0] || null
        if (channel?.streams?.length) break
      }
      setSelected(current => current?.match?.id === match.id ? { match, channel, loading: false } : current)
    } catch {
      setSelected(current => current?.match?.id === match.id ? { match, channel: null, loading: false } : current)
    }
  }
  const card = (match, group) => {
    const hasScore = match.homeScore !== null && match.homeScore !== undefined && match.awayScore !== null && match.awayScore !== undefined
    return <button key={match.id || `${match.homeTeam}-${match.awayTeam}`} className="tizen-sport-card" onClick={() => choose(match)} style={match.backgroundUrl ? { backgroundImage: `linear-gradient(0deg, rgba(3,7,16,.9), rgba(3,7,16,.12)),url(${match.backgroundUrl})` } : undefined}>
      <div className="sports-card-head"><span className={match.isLive ? 'red-live sports-live-pill' : 'sports-kickoff'}>{match.isLive ? '● AO VIVO' : match.timeStr || 'EM BREVE'}</span><small>{match.leagueName || group}</small></div>
      <main className={hasScore ? 'has-score' : ''}><figure>{match.homeBadgeUrl && <img src={match.homeBadgeUrl} alt="" />}<span><b>{match.homeTeam}</b>{hasScore && <strong className="team-score">{match.homeScore}</strong>}</span></figure><i>×</i><figure>{match.awayBadgeUrl && <img src={match.awayBadgeUrl} alt="" />}<span><b>{match.awayTeam}</b>{hasScore && <strong className="team-score">{match.awayScore}</strong>}</span></figure></main>
      <small className="sports-card-date">{sportsDateLabel(match.dateStr)}</small>
    </button>
  }
  return <TizenShell account={account} section={section} setSection={setSection} logout={logout} backdrop={'https://acodes.pro/mytv_backend/assets/footballwallpaper.png'}>
    {selected && <section className="sports-player" style={{ '--video-ambient': ambient }}><div className="sports-player-heading"><span className="red-live">{selected.match.isLive ? '● AO VIVO' : 'TRANSMISSÃO'}</span><h2>{selected.match.homeTeam} × {selected.match.awayTeam}</h2><button onClick={() => setSelected(null)}>Fechar</button></div><div className="sports-playback-layout"><div>{selected.channel ? <StreamVideo eventTitle={selected.match.homeTeam + ' × ' + selected.match.awayTeam} channel={selected.channel} token={token} onAmbientChange={receiveAmbient} /> : selected.loading ? <div className="player-spinner" aria-label="Carregando transmissão" /> : <div className="workspace-empty">A transmissão deste evento ainda não possui um canal vinculado.<ReportButton kind="Esporte" title={selected.match.homeTeam + ' × ' + selected.match.awayTeam} token={token} /></div>}</div><SportsDetails fixtureId={selected.match.id} match={selected.match} /></div></section>}
    <div className="sports-filter">{categories.map(item => <button key={item} className={item === sport ? 'active' : ''} onClick={() => setSport(item)}><SportCategoryIcon category={item} /><span>{item}</span></button>)}</div>
    {Object.keys(groups).length ? <div className="sports-groups">{Object.entries(groups).map(([group, items]) => <section key={group}><h2>{group}</h2><div className="sports-row">{items.map(match => card(match, group))}</div></section>)}</div> : <div className="workspace-empty">Não há eventos disponíveis neste momento.</div>}
  </TizenShell>
}
function MediaCard({ item, onOpen, showRating = true }) { const title = item.title || item.name || 'Título não disponível'; const imdb = item.imdb_rating || item.imdbRating || item.ratings?.imdb || item.vote_average; return <button className="watch-media-card" onClick={() => onOpen?.(item)}><img src={item.poster_thumb_url || item.poster_url || item.poster_path || ''} alt="" /><b>{title}</b>{showRating && <small>{imdb ? `IMDb ${Number(imdb).toLocaleString('pt-BR', { maximumFractionDigits: 1 })}` : 'IMDb —'}</small>}</button> }
export function PlatformWorkspace({ account, logout, section, setSection, hub, onClose, onOpenMedia }) {
  const [collections,setCollections]=useState([]); const [loading,setLoading]=useState(true); const [intro,setIntro]=useState(Boolean(hub?.intro));
  useEffect(()=>{if(!hub)return;const controller=new AbortController();const queries=[['Top 10','trending'],['Filmes em alta','trending','movie'],['Séries em alta','trending','tv'],['Lançamentos','releases'],[`Séries Originais ${hub.name}`,'originals','tv'],['Filmes mais bem avaliados','acclaimed','movie'],['Séries mais bem avaliadas','acclaimed','tv']];setLoading(true);Promise.all(queries.map(([title,collection,kind])=>{const params=new URLSearchParams({rating:'all',page:'1',provider:hub.provider,collection});if(kind)params.set('media_kind',kind);return fetch(`${API}/search_tmdb.php?${params}`,{signal:controller.signal}).then(response=>response.ok?response.json():null).then(data=>({title,items:(title === 'Top 10' ? data?.results?.slice(0,10) : data?.results) || []})).catch(()=>({title,items:[]}))})).then(rows=>{if(!controller.signal.aborted)setCollections(rows.filter(row=>row.items.length))}).finally(()=>{if(!controller.signal.aborted)setLoading(false)});return()=>controller.abort()},[hub?.id]);
  useEffect(()=>{if(!intro)return;const timer=window.setTimeout(()=>setIntro(false),12000);return()=>window.clearTimeout(timer)},[intro]);
  if(!hub)return null;
  return <TizenShell account={account} section={section} setSection={setSection} logout={logout} backdrop={hub.logo}><section className="platform-workspace" style={{'--platform-color':hub.color}}><header className="platform-header"><button onClick={onClose}>← Voltar</button><img src={hub.logo} alt={hub.name}/><div><p>CATÁLOGO EXCLUSIVO</p><h2>{hub.name}</h2></div></header>{loading?<div className="platform-loading">Carregando catálogo…</div>:collections.length?<div className="platform-rows">{collections.map(row=><section key={row.title}><h2>{row.title}</h2><div>{row.items.map(item=><MediaCard key={`${row.title}-${item.id}`} item={item} onOpen={onOpenMedia}/>)}</div></section>)}</div>:<div className="platform-loading">Nenhum título disponível neste catálogo agora.</div>}{intro&&<div className="platform-intro"><video autoPlay playsInline onEnded={()=>setIntro(false)} onError={()=>setIntro(false)} src={hub.intro}/></div>}</section></TizenShell>
}
function LegacyMediaWorkspace({ account, logout, catalog, type, section, setSection }) {
  const collections = Object.entries(type === 'series' ? catalog?.series || {} : catalog?.movies || {}); const heroItem = collections[0]?.[1]?.[0]; const heroImage = heroItem?.backdrop_url || heroItem?.backdrop_path || heroItem?.poster_url; const [detail, setDetail] = useState(null)
  return <TizenShell account={account} section={section} setSection={setSection} logout={logout} backdrop={detail?.backdrop_url || detail?.backdrop_path || heroImage}>{detail ? <section className="media-detail"><button onClick={() => setDetail(null)}>← Voltar</button><img src={detail.poster_thumb_url || detail.poster_url || detail.poster_path || ''} alt="" /><div><p>{type === 'series' ? 'SÉRIE' : 'FILME'}</p><h2>{detail.title || detail.name}</h2><b>{detail.imdb_rating || detail.vote_average ? `IMDb ${detail.imdb_rating || detail.vote_average}` : 'IMDb —'}</b><span>{detail.overview || 'Informações deste título serão disponibilizadas em breve.'}</span><button><PlayIcon />Assistir</button></div></section> : <><section className="media-hero"><p>{type === 'series' ? 'SÉRIES' : 'FILMES'}</p><h2>{heroItem?.title || heroItem?.name || 'Um título para cada momento.'}</h2><span>{heroItem?.overview || 'Descubra seu próximo conteúdo favorito no catálogo MyTV.'}</span>{heroItem && <b>{heroItem.imdb_rating || heroItem.vote_average ? `IMDb ${heroItem.imdb_rating || heroItem.vote_average}` : 'IMDb —'}</b>}</section><div className="media-rows">{collections.slice(0, 8).map(([title, items]) => <section key={title}><h2>{title.replaceAll('_', ' ')}</h2><div>{items.slice(0, 8).map(item => <MediaCard item={item} onOpen={setDetail} key={item.id || `${title}-${item.title}`} />)}</div></section>)}</div></>}</TizenShell>
}

const mediaTitle = item => item?.title || item?.name || 'Título não disponível'
const mediaKind = item => (item?.media_type || item?.mediaType || (item?.name && !item?.title ? 'tv' : 'movie')) === 'tv' ? 'tv' : 'movie'
const mediaDuration = value => { const minutes = Number(value || 0); return minutes ? `${Math.floor(minutes / 60) ? `${Math.floor(minutes / 60)}h ` : ''}${minutes % 60 ? `${minutes % 60}min` : ''}`.trim() : '' }
const mediaClock = value => { const total = Math.max(0, Math.floor(Number(value) || 0)); return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}` }
const mediaProgressKey = (type, id, season = 0, episode = 0) => `${type}:${id}:${season}:${episode}`
const contentRating = value => { const code = String(value || '').trim().toUpperCase(); if (!code) return null; const brazilian = /^(L|LIVRE|10|12|14|16|18)$/.test(code); if (brazilian) { const age = code.match(/[0-9]+/)?.[0] || ''; return { code: age || 'L', tone: age || 'L', title: 'Classificação Indicativa', text: age ? 'Não recomendado para menores de ' + age + ' anos.' : 'Livre para todos os públicos.' } } const ages = { G: 0, PG: 10, 'PG-13': 13, R: 17, 'NC-17': 18, 'TV-Y': 0, 'TV-Y7': 7, 'TV-Y7-FV': 7, 'TV-G': 0, 'TV-PG': 10, 'TV-14': 14, 'TV-MA': 18, MA: 18 }; const age = ages[code]; if (age === undefined) return null; const tone = code.startsWith('TV-') || code === 'MA' ? 'US' : (age || 'L'); return { code, tone, title: 'Classificação Indicativa Americana', text: 'Conteúdo destinado ao público ' + code + (age ? '; pode ser inadequado para menores de ' + age + ' anos.' : '.') } }
const contentRatingNode = info => { const row = document.createElement('div'); row.className = 'content-rating'; const badge = document.createElement('b'); badge.className = 'content-rating-badge rating-' + info.tone; if (/^TV-/.test(info.code)) { badge.classList.add('rating-tv'); const top = document.createElement('span'); top.textContent = 'TV'; const bottom = document.createElement('span'); bottom.textContent = info.code.slice(3); badge.append(top, bottom) } else badge.textContent = info.code; const copy = document.createElement('span'); const title = document.createElement('strong'); title.textContent = info.title; const text = document.createElement('small'); text.textContent = info.text; copy.append(title, text); row.append(badge, copy); return row }
function RatingBadge({ source, value }) { const number = Number(value); if (!Number.isFinite(number)) return null; const spec = { imdb: ['IMDb', 'imdb'], tmdb: ['TMDB', 'tmdb'], trakt: ['✓', 'trakt'], tomatoes: ['●', 'tomatoes'], audience: ['⌁', 'audience'], metacritic: ['m', 'metacritic'] }[source]; if (!spec) return null; const suffix = ['tomatoes', 'audience'].includes(source) ? '%' : ''; const label = { imdb: 'IMDb', tmdb: 'TMDB', trakt: 'Trakt', tomatoes: 'Rotten Tomatoes — crítica', audience: 'Rotten Tomatoes — público', metacritic: 'Metacritic' }[source]; return <span className={`rating-badge rating-${spec[1]}`} title={label}><i aria-hidden="true">{spec[0]}</i><b>{number.toLocaleString('pt-BR', { maximumFractionDigits: source === 'imdb' ? 1 : 0 })}{suffix}</b></span> }

function watchVodRoute(entry) {
  if (!entry || entry.infoHash) return null
  if (/^froststream(?:\s|\/|$)/i.test(String(entry.name || '').trim())) {
    try {
      const url = new URL(entry.url)
      if (url.protocol === 'https:' && !url.username && !url.password) {
        return { ...entry, directFrost: true }
      }
    } catch { /* Use the signed proxy if available. */ }
  }
  return entry.proxy_url ? entry : null
}

function vodMessage(reason) {
  if (reason?.mediaError === 3 || reason?.mediaError === 4 || reason?.type === 'mediaError' || reason?.type === 'hls-not-supported')
    return 'Este navegador não conseguiu reproduzir o formato do vídeo. Tente outra fonte ou outro dispositivo.'
  if (reason?.type === 'networkError' || reason?.mediaError === 2 || reason === 'stalled')
    return 'A transmissão foi interrompida. Confira sua conexão e tente novamente.'
  if (reason === 'resume-timeout') return 'Não conseguimos retomar o vídeo de onde você parou. Tente novamente.'
  return 'Não conseguimos reproduzir este título agora. Tente novamente em alguns minutos.'
}

function VodPlayer({ item, mediaType, season = 0, episode = 0, token, onAmbientChange, onProgress, resumePosition = 0, nextEpisode = null, onNextEpisode }) {
  const videoRef = useRef(null); const canvasRef = useRef(null); const restoring = useRef(true); const lastSavedRef = useRef(-10); const progressQueueRef = useRef(Promise.resolve()); const [sources, setSources] = useState([]); const [sourceIndex, setSourceIndex] = useState(0); const [status, setStatus] = useState('Buscando fontes…'); const [alertState, setAlertState] = useState(''); const [ambient, setAmbient] = useState('transparent'); const [showNext, setShowNext] = useState(false); const source = sources[sourceIndex]
  const [diagnostic, setDiagnostic] = useState(null)
  const [fullFor, setFullFor] = useState(null)
  const checkpoint = useRef(Number(resumePosition) || 0)
  const lastPayload = useRef(null)
  const [retry, setRetry] = useState(0)
  const retryUsed = useRef(false)
  const reports = useRef(Promise.resolve())
  const report = (entry, failure) => {
    if (!entry.priorityId || globalThis.navigator?.onLine === false) return
    reports.current = reports.current.then(() => priority(token, content, entry.priorityId, failure, entry.provider_id))
  }
  useEffect(() => { lastSavedRef.current = -10; setShowNext(false) }, [item?.id, season, episode])
  const content = mediaType === 'tv' ? 'series:' + item.imdb_id + ':' + season + ':' + episode : 'movie:' + item.imdb_id
  const quick = fullFor !== content
  useEffect(() => { let alive = true; setDiagnostic(null); setSources([]); setSourceIndex(0); setStatus('Buscando fontes…'); const hint = priority(token, content); const params = new URLSearchParams({ imdb_id: item.imdb_id || '', type: mediaType === 'tv' ? 'series' : 'movie' }); if (mediaType === 'tv') { params.set('season', String(season)); params.set('episode', String(episode)) } if (quick) params.set('fast','1'); fetch(`${API}/get_vod_sources.php?${params}`, { headers: { Authorization: `Bearer ${token}` } }).then(async response => { const data = await response.json().catch(() => null); if (!response.ok || !Array.isArray(data?.streams)) throw Object.assign(new Error('VOD'), {http:response.status}); return data }).then(async data => { if (!alive) return; const playable = (data?.streams || []).map(watchVodRoute).filter(Boolean); const identified = await Promise.all(playable.map(entry => identifyVod(entry).catch(() => entry)))
    const ranked = prefer(identified, await hint)
    if (!alive) return
    const partial = quick && data?.partial === true
    if (partial && !ranked.length) { setFullFor(content); return }
    setSources(ranked.map(entry => ({ ...entry, partial, url: entry.directFrost ? entry.url : entry.proxy_url }))); if (!ranked.length) setDiagnostic(data.streams.length ? 'NO_WEB_SOURCE' : 'NO_SOURCE')
    setStatus(ranked.length ? '' : 'Este título está indisponível neste navegador no momento.') }).catch(error => { if (alive) { setDiagnostic(error.http ? 'VOD · HTTP ' + error.http : 'VOD_NETWORK_ERROR'); setStatus('Não conseguimos carregar o vídeo. Confira sua conexão e tente novamente.') } }); return () => { alive = false } }, [item?.imdb_id, mediaType, season, episode, token, quick])
  useEffect(() => { const video = videoRef.current; if (!video || !source?.url) return;
    setDiagnostic(null)
    // O elemento <video> é reutilizado entre episódios. Sem limpar a posição
    // anterior, alguns browsers iniciam a nova playlist perto do fim e o
    // episódio é marcado como concluído sem ter sido visto.
    restoring.current = true
    try { video.pause(); video.removeAttribute('src'); video.load() } catch {}
    const fail = reason => { if (sourceIndex + 1 < sources.length) { setStatus('Trocando de fonte…'); setSourceIndex(value => value + 1) } else if (source.partial) {
      setStatus('Buscando outras fontes…')
      setFullFor(content)
    } else {
      const code = [reason?.type || reason, reason?.mediaError, reason?.details, reason?.http && 'HTTP ' + reason.http]
        .filter(value => value && /^[a-zA-Z0-9_ -]{1,72}$/.test(String(value))).join(' · ')
      setDiagnostic('Fonte ' + (sourceIndex + 1) + ' · ' + (source.directFrost ? 'HTTPS direto' : 'Proxy') + ' · ' + (code || 'PLAYBACK_ERROR'))
      setStatus(vodMessage(reason))
    } }
    let failed = false
    let beginPlayback
    const target = checkpoint.current
    let lastMovement = Date.now()
    let previous = -1
    let lastSeek = -Infinity
    const restore = () => {
      if (failed || !beginPlayback || !restoring.current || video.readyState < 1 || video.seeking) return
      // A manifest can temporarily advertise only its first segment.
      // Never turn a short initial duration into a seek to zero.
      if (target > 0 && Math.abs(video.currentTime - target) > 0.25) {
        if (Date.now() - lastSeek < 2000) return
        if (Number.isFinite(video.duration) && video.duration <= target) return
        lastSeek = Date.now()
        try { video.currentTime = target } catch { /* wait for seekable data */ }
        return
      }
      restoring.current = false
      lastMovement = Date.now()
      previous = video.currentTime
      setStatus('')
      beginPlayback()
    }
    const ready = play => { beginPlayback = play; restore() }
    const seekEvents = ['loadeddata','canplay','seeked','durationchange','progress','playing']
    seekEvents.forEach(event => video.addEventListener(event, restore))
    const remember = () => {
      if (!restoring.current && !video.seeking && !video.ended && video.currentTime > 0) {
        checkpoint.current = video.currentTime
      }
    }
    video.addEventListener('timeupdate', remember)
    const retryProxy = source.directFrost && source.proxy_url && source.proxy_url !== source.url
    const failRoute = reason => {
      if (failed) return
      console.warn('[MyTV VOD]', JSON.stringify({
        source: sourceIndex + 1, route: source.directFrost ? 'direct' : 'proxy',
        type: reason?.type || String(reason), code: reason?.mediaError || reason?.details,
        http: reason?.http, target, current: video.currentTime, duration: video.duration,
        seeking: video.seeking, restoring: restoring.current, ready: video.readyState
      }))
      remember()
      save(false, true)
      restoring.current = true
      failed = true
      if (retryProxy) {
        setStatus('Reconectando…')
        setSources(list => list.map(entry => entry === source
          ? { ...entry, directFrost: false, url: entry.proxy_url }
          : entry))
        return
      }
      if (!retryUsed.current && checkpoint.current > 0 && (reason === 'stalled' || reason?.type === 'networkError' || reason?.type === 'native-video-error')) {
        retryUsed.current = true
        setStatus('Reconectando…')
        setRetry(n => n + 1)
        return
      }
      report(source, true)
      fail(reason)
    }
    const detach = attachMyTVPlayer(video, source, false, ready, failRoute, undefined, target)
    let confirmed = false
    const confirm = () => {
      if (failed || confirmed || restoring.current || video.seeking || video.paused || video.readyState < 2 || !video.videoWidth) return
      confirmed = true
      report(source, false)
    }
    const stop = firstFrame(video, confirm)
    video.addEventListener('timeupdate', confirm)
    const flushPosition = () => { remember(); save(false, true, video) }
    const onHidden = () => { if (document.hidden) flushPosition() }
    window.addEventListener('pagehide', flushPosition)
    document.addEventListener('visibilitychange', onHidden)
    const watchdog = setInterval(() => {
      if (failed) return
      restore()
      if (video.ended || document.hidden || globalThis.navigator?.onLine === false ||
          (video.paused && !restoring.current) || (video.seeking && !restoring.current)) {
        lastMovement = Date.now()
        return
      }
      if (!restoring.current && video.currentTime !== previous) {
        previous = video.currentTime
        lastMovement = Date.now()
      }
      if (Date.now() - lastMovement > (restoring.current ? 22000 : 15000)) failRoute(restoring.current ? 'resume-timeout' : 'stalled')
    }, 1000)
    return () => {
      remember()
      save(false, true, video)
      restoring.current = true
      failed = true
      clearInterval(watchdog)
      window.removeEventListener('pagehide', flushPosition)
      document.removeEventListener('visibilitychange', onHidden)
      video.removeEventListener('timeupdate', confirm)
      seekEvents.forEach(event => video.removeEventListener(event, restore))
      video.removeEventListener('timeupdate', remember)
      stop()
      detach()
    }
  }, [source, sourceIndex, sources.length, token, content, retry])
  useEffect(() => { const video = videoRef.current; const canvas = canvasRef.current; const context = canvas?.getContext('2d', { willReadFrequently: true }); if (!video || !canvas || !context) return; let frame = 0; let last = 0; const sample = now => { if (now - last > 800 && video.readyState >= 2 && video.videoWidth) { last = now; try { canvas.width = 16; canvas.height = 10; context.drawImage(video, 0, 0, 16, 10); const pixels = context.getImageData(0, 0, 16, 10).data; let r = 0, g = 0, b = 0, count = 0; for (let offset = 0; offset < pixels.length; offset += 16) { r += pixels[offset]; g += pixels[offset + 1]; b += pixels[offset + 2]; count += 1 } const color = `rgb(${Math.max(20, Math.round(r / count))},${Math.max(20, Math.round(g / count))},${Math.max(20, Math.round(b / count))})`; setAmbient(color); onAmbientChange?.(color) } catch {} } frame = requestAnimationFrame(sample) }; frame = requestAnimationFrame(sample); return () => cancelAnimationFrame(frame) }, [item?.id, season, episode, onAmbientChange])
  const save = (completed = false, force = false, video = videoRef.current) => { if (restoring.current || !Number.isFinite(video?.duration) || !video.duration || (!completed && (video.ended || !video.currentTime))) return; const now = Date.now(); if (!force && now - lastSavedRef.current < 10_000) return; lastSavedRef.current = now; const payload = { position_seconds: completed ? video.duration : video.currentTime || 0, duration_seconds: video.duration, completed }; if (lastPayload.current?.completed || (lastPayload.current?.position_seconds === payload.position_seconds && !completed)) return; lastPayload.current = payload; progressQueueRef.current = progressQueueRef.current.catch(() => {}).then(() => onProgress?.(payload)) }; const subscribeAvailability = async () => { setAlertState('Ativando alerta…'); try { const response = await fetch(`${API}/watch_availability_alerts.php`, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` }, body: JSON.stringify({ action: 'subscribe', media_type: mediaType, tmdb_id: item.id, imdb_id: item.imdb_id || '', season_number: season, episode_number: episode, title: mediaTitle(item), poster_url: item.poster_url || item.poster_path || '' }) }); const data = await response.json().catch(() => null); if (!response.ok) throw new Error(data?.message || 'Não foi possível ativar o alerta.'); setAlertState('Alerta ativado.'); } catch { setAlertState('Não foi possível ativar o alerta. Tentar novamente'); } }
  return <section className="vod-stage" style={{ '--video-ambient': ambient }}><div className="vod-ambient" /><div className="watch-player"><canvas ref={canvasRef} className="ambient-sampler" aria-hidden="true" />{!status && <ReportButton token={token} kind={mediaType === 'tv' ? 'Série' : 'Filme'} title={mediaTitle(item) + (mediaType === 'tv' ? ' · T' + season + ' E' + episode : '')} source={source} overlay />}<video ref={videoRef} controls playsInline onTimeUpdate={event => { const video = event.currentTarget; const remaining = Number(video.duration) - Number(video.currentTime); if (nextEpisode && video.currentTime > 10 && Number.isFinite(remaining) && remaining <= 30) setShowNext(true); save(false) }} onPause={() => save(false, true)} onSeeked={() => save(false, true)} onEnded={() => save(true, true)} /><button type="button" className="player-fullscreen" onClick={() => requestPlayerFullscreen(videoRef.current)} aria-label="Tela cheia" title="Tela cheia"><FullscreenIcon /></button>{status && <div className="watch-player-state">{diagnostic ? <div className="player-failure"><h3>Não foi possível reproduzir este título</h3><p role="alert">{status}</p><details key={diagnostic}><summary>Detalhes técnicos</summary><code>{diagnostic}</code></details><ReportButton token={token} kind={mediaType === 'tv' ? 'Série' : 'Filme'} title={mediaTitle(item) + (mediaType === 'tv' ? ' · T' + season + ' E' + episode : '')} source={source} /><button onClick={subscribeAvailability} disabled={alertState === 'Ativando alerta…'}>{alertState || 'Avisar quando estiver disponível'}</button></div> : <div className="player-spinner" aria-label="Carregando reprodução" />}</div>}</div><div className="vod-controls"><ReportButton token={token} kind={mediaType === 'tv' ? 'Série' : 'Filme'} title={mediaTitle(item) + (mediaType === 'tv' ? ' · T' + season + ' E' + episode : '')} source={source} /><div><b>{mediaType === 'tv' ? `T${season} · E${episode}` : 'Filme'}</b><small>Reprodução em andamento</small></div>{showNext && nextEpisode && <button type="button" className="vod-next-episode" onClick={() => { save(true, true); onNextEpisode?.() }}>Próximo episódio · T{nextEpisode.season_number} E{nextEpisode.episode_number} <PlayIcon /></button>}{sources.length > 1 && <button onClick={() => { setStatus('Trocando de fonte…'); save(false, true); setSourceIndex(index => (index + 1) % sources.length) }}>Trocar fonte</button>}<span>Legendas e áudio são disponibilizados pela fonte selecionada.</span></div></section>
}

const titleKey = item => mediaKind(item) + ':' + item.id
function kidsEligible(item) {
  const animated = Array.isArray(item.genres) && item.genres.some(g => Number(g.id ?? g) === 16 || /^(animação|animation|anime|desenho)$/i.test(g.name || g))
  const rating = String(item.certification_br || item.certification || item.certification_us || '').trim().toUpperCase()
  return animated && !item.adult && /^(L|LIVRE|10|12|14|16|G|PG|PG-13|TV-Y|TV-Y7|TV-Y7-FV|TV-G|TV-PG|TV-14)$/.test(rating)
}

function useCollections(catalog, type) {
  const [kids, setKids] = useState(null)
  useEffect(() => {
    if (type !== 'kids' || !catalog) return
    const controller = new AbortController()
    const {signal} = controller
    const candidates = new Map()
    for (const group of [catalog.kids, catalog.movies, catalog.series]) {
      for (const item of Object.values(group || {}).flat()) {
        if (!item?.id || item.adult) continue
        if (group !== catalog.kids && ![].concat(item.genres || []).some(g => Number(g.id ?? g) === 16 || /animação|animation|anime/i.test(g.name || g))) continue
        candidates.set(titleKey(item), item)
      }
    }
    const queue = [...candidates.values()]
    const allowed = new Map()
    function publish() {
      const items = [...candidates.keys()].map(key => allowed.get(key)).filter(Boolean)
      setKids([['Filmes de animação', items.filter(x => mediaKind(x) === 'movie')],
        ['Séries animadas', items.filter(x => mediaKind(x) === 'tv')]].filter(([,list]) => list.length))
    }
    async function worker() {
      while (!signal.aborted && queue.length) {
        const entry = queue.shift()
        const kind = mediaKind(entry)
        try {
          const response = await fetch(API + '/get_media_details.php?id=' + encodeURIComponent(entry.id) + '&type=' + kind, {signal})
          if (!response.ok) continue
          const {item} = await response.json()
          if (!signal.aborted && item && kidsEligible(item)) {
            allowed.set(titleKey(entry), {...entry, ...item, id:entry.id, media_type:kind})
            publish()
          }
        } catch { /* Sem classificação confirmada, o título fica fora da seleção. */ }
      }
    }
    Promise.all([worker(),worker(),worker()]).then(() => { if (!signal.aborted) publish() })
    return () => controller.abort()
  }, [type, catalog])
  const rows = useMemo(() => type === 'kids' ? kids || [] :
    Object.entries(catalog?.[type] || {}).filter(([,items]) => Array.isArray(items) && items.length), [catalog,type,kids])
  return [rows, type === "kids" ? kids === null : !catalog]
}

function CatalogLogo({item}) {
  const [url,setUrl] = useState(item.logo_url || '')
  const [failed,setFailed] = useState(false)
  useEffect(() => {
    if (url || failed) return
    const controller = new AbortController()
    fetch(API + '/get_media_logo.php?id=' + encodeURIComponent(item.id) + '&type=' + mediaKind(item), {signal:controller.signal})
      .then(r => r.ok ? r.json() : null).then(data => setUrl(data?.logo_url || '')).catch(() => {})
    return () => controller.abort()
  }, [item.id,url,failed])
  return url && !failed ? <img className="banner-logo" src={url} alt={mediaTitle(item)} onError={() => setFailed(true)} /> : <h2>{mediaTitle(item)}</h2>
}

function lastEpisode(rows, id) {
  return rows.filter(r => r.media_type === 'tv' && Number(r.tmdb_id) === Number(id) &&
    r.season_number > 0 && r.episode_number > 0)[0]

}

export function MediaWorkspace({ account, token, logout, catalog, type, section, setSection, initialItem = null }) {
  const [collections,pending] = useCollections(catalog, type)
  const banners = useMemo(() => {
    const entries = collections.flatMap(([,list]) => list)
    const unique = [...new Map(entries.map(x => [titleKey(x),x])).values()]
    const illustrated = unique.filter(x => x.backdrop_large_url || x.backdrop_url)
    return (illustrated.length ? illustrated : unique).slice(0,8)
  },[collections])
  const [slide, setSlide] = useState(0)
  const hero = banners[slide % banners.length]
  const [paused, pause] = useState(false)
  const [selected, setSelected] = useState(initialItem); const [details, setDetails] = useState(null); const [ratings, setRatings] = useState({}); const [logo, setLogo] = useState(''); const [chosenSeason, setSeason] = useState(null); const [state, setState] = useState({ favorites: [], progress: [] }); const [playing, setPlaying] = useState(null); const [ambient, setAmbient] = useState('transparent'); const [episodesLoading, setEpisodesLoading] = useState(false); const loadedMediaId = useRef(null)
  const latest = mediaKind(selected) === 'tv' ? lastEpisode(state.progress, selected?.id) : null
  const season = chosenSeason ?? Number(latest?.season_number || 1)
  useEffect(() => {
    if (selected || paused || banners.length < 2) return
    const timer = setInterval(() => { if (!document.hidden) setSlide(n => (n+1)%banners.length) }, 6500)
    return () => clearInterval(timer)
  }, [selected, paused, banners.length])
  const chooseTitle = value => {
    loadedMediaId.current = null
    setDetails(null)
    setSeason(null)
    setSelected(value)
    window.scrollTo(0,0)
  }
  const [historyReady, setHistoryReady] = useState(false)
  const [historyAttempt, retryHistory] = useState(0)
  useEffect(() => { let active = true; setHistoryReady(false); const controller = new AbortController(); const timeout = setTimeout(() => controller.abort(), 8000); fetch(`${API}/watch_media_state.php`, { headers: { Authorization: `Bearer ${token}` }, signal: controller.signal }).then(response => response.ok ? response.json() : null).then(data => { const saved = data?.state || data; if (!active) return
    if (!data?.success) throw new Error('history unavailable')
    setState({ favorites: saved.favorites || [], progress: saved.progress || [] })
    setHistoryReady(true)
  }).catch(() => { if (active) setHistoryReady(null) }).finally(() => clearTimeout(timeout))
  return () => { active = false; clearTimeout(timeout); controller.abort() } }, [token, historyAttempt])
  useEffect(() => { if (!selected?.id) return; const kind = mediaKind(selected); const controller = new AbortController(); const isNewTitle = loadedMediaId.current !== selected.id; if (isNewTitle) { setDetails(null); setLogo(''); setPlaying(null); setAmbient('transparent') } else if (kind === 'tv') setEpisodesLoading(true); const query = `id=${encodeURIComponent(selected.id)}&type=${kind}${kind === 'tv' ? `&season_number=${encodeURIComponent(season)}` : ''}`; Promise.all([fetch(`${API}/get_media_details.php?${query}`, { signal: controller.signal }).then(response => response.ok ? response.json() : null), fetch(`${API}/get_imdb_rating.php?id=${encodeURIComponent(selected.id)}&type=${kind}`, { signal: controller.signal }).then(response => response.ok ? response.json() : null), fetch(`${API}/get_media_logo.php?id=${encodeURIComponent(selected.id)}&type=${kind}`, { signal: controller.signal }).then(response => response.ok ? response.json() : null)]).then(([info, rating, logoData]) => { if (!controller.signal.aborted) { if (info?.item) { setDetails(info); loadedMediaId.current = selected.id } setRatings(rating?.ratings || {}); setLogo(logoData?.logo_url || ''); setEpisodesLoading(false) } }).catch(() => { if (!controller.signal.aborted) setEpisodesLoading(false) }); return () => controller.abort() }, [selected?.id, selected?.media_type, season])
  const kind = selected ? mediaKind(selected) : type === 'series' ? 'tv' : 'movie'; const item = details?.item || selected; const title = mediaTitle(item); const cardMeta = { title, poster_url: item?.poster_thumb_url || item?.poster_url || '', backdrop_url: item?.backdrop_large_url || item?.backdrop_url || '' }; const progressFor = (seasonNumber = 0, episodeNumber = 0) => state.progress.find(row => mediaProgressKey(row.media_type, row.tmdb_id, row.season_number, row.episode_number) === mediaProgressKey(kind, item?.id, seasonNumber, episodeNumber)); const favorite = state.favorites.some(row => row.media_type === kind && Number(row.tmdb_id) === Number(item?.id)); const setFavorite = async () => { const value = !favorite; setState(current => ({ ...current, favorites: value ? [{ media_type: kind, tmdb_id: item.id, ...cardMeta }, ...current.favorites] : current.favorites.filter(row => !(row.media_type === kind && Number(row.tmdb_id) === Number(item.id))) })); try { await fetch(`${API}/watch_media_state.php`, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` }, body: JSON.stringify({ action: 'favorite', media_type: kind, tmdb_id: item.id, favorite: value, ...cardMeta }) }) } catch {} }; const saveProgress = async values => { const row = { media_type: kind, tmdb_id: item.id, season_number: playing?.season || 0, episode_number: playing?.episode || 0, ...cardMeta, ...values, ...(values.completed && nextEpisode ? {next_season: Number(nextEpisode.season_number || season), next_episode: Number(nextEpisode.episode_number)} : {}), completed_at: values.completed ? new Date().toISOString() : null, updated_at: new Date().toISOString() }; setState(current => ({ ...current, progress: [...(row.next_episode ? [{...row, season_number: row.next_season, episode_number: row.next_episode, completed: false, completed_at: null, position_seconds: 0, duration_seconds: 0}] : []), row, ...current.progress.filter(itemState => mediaProgressKey(itemState.media_type, itemState.tmdb_id, itemState.season_number, itemState.episode_number) !== mediaProgressKey(row.media_type, row.tmdb_id, row.season_number, row.episode_number))] })); try { const res = await fetch(`${API}/watch_media_state.php`, { method: 'POST', keepalive: true, headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` }, body: JSON.stringify({ action: 'progress', ...row }) }); if (!res.ok) console.warn('[MyTV progress]', res.status) } catch { console.warn('[MyTV progress] offline') } }
  const open = (seasonNumber = 0, episodeNumber = 0) => setPlaying({ season: seasonNumber, episode: episodeNumber }); const resume = kind === 'tv' ? (Number(latest?.season_number) === season ? latest : null) : progressFor(); const backdrop = item?.backdrop_large_url || item?.backdrop_url || selected?.backdrop_url || hero?.backdrop_url || ''
  useEffect(() => { if (!details || !item) return; const host = document.querySelector('.media-details-page .media-ratings'); if (!host) return; const values = { ...ratings }; if (values.imdb == null && (item.imdb_rating || item.vote_average)) values.imdb = item.imdb_rating || item.vote_average; const brands = { imdb: ['IMDb', 'IMDb'], tmdb: ['TMDB', 'TMDB'], trakt: ['✓', 'Trakt'], tomatoes: ['●', 'Rotten Tomatoes — crítica'], audience: ['⌁', 'Rotten Tomatoes — público'], metacritic: ['m', 'Metacritic'] }; host.replaceChildren(...['imdb', 'tmdb', 'trakt', 'tomatoes', 'audience', 'metacritic'].flatMap(source => { const value = Number(values[source]); if (!Number.isFinite(value)) return []; const badge = document.createElement('span'); badge.className = `rating-badge rating-${source}`; badge.title = brands[source][1]; const mark = document.createElement('i'); mark.textContent = brands[source][0]; const score = document.createElement('b'); score.textContent = `${value.toLocaleString('pt-BR', { maximumFractionDigits: source === 'imdb' ? 1 : 0 })}${source === 'tomatoes' || source === 'audience' ? '%' : ''}`; badge.append(mark, score); return [badge] })); }, [details, ratings, item, playing])
  useEffect(() => { const list = document.querySelector('.media-details-page .episode-list'); if (list) list.classList.toggle('is-loading', episodesLoading) }, [episodesLoading, details])
  const episodes = details?.episodes || []
  const start = episodes.findIndex(e => Number(e.episode_number) === Number(resume?.episode_number))
  const displayEpisodes = start > 0 ? episodes.slice(start).concat(episodes.slice(0,start)) : episodes
  useEffect(() => {
    if (!details || kind !== 'tv') return
    const list = document.querySelector('.media-details-page .episode-list')
    if (list) list.scrollLeft = 0
    const tab = document.querySelector('.media-details-page .season-tabs .active')
    if (tab) tab.parentElement.scrollLeft = tab.offsetLeft - tab.parentElement.offsetLeft
  }, [details,kind])
  useEffect(() => { const hero = document.querySelector('.media-details-page .media-details-hero'); const overview = hero?.querySelector(':scope > p'); if (!hero || !overview) return; hero.querySelectorAll('.content-ratings').forEach(node => node.remove()); const rating = contentRating(item?.certification_br || item?.certification) || contentRating(item?.certification_us); if (!rating) return; const wrap = document.createElement('div'); wrap.className = 'content-ratings'; wrap.append(contentRatingNode(rating)); overview.insertAdjacentElement('afterend', wrap) }, [details, item?.certification, item?.certification_br, item?.certification_us])
  useEffect(() => { const hero = document.querySelector('.media-details-page .media-details-hero'); const overview = hero?.querySelector(':scope > p'); if (!hero || !overview || !window.matchMedia('(max-width: 760px)').matches) return; const old = hero.querySelector('.synopsis-toggle'); old?.remove(); if (overview.scrollHeight <= 100) return; overview.classList.add('synopsis-collapsed'); const button = document.createElement('button'); button.type = 'button'; button.className = 'synopsis-toggle'; button.textContent = 'Ver mais'; button.onclick = () => { const open = overview.classList.toggle('synopsis-expanded'); overview.classList.toggle('synopsis-collapsed', !open); button.textContent = open ? 'Ver menos' : 'Ver mais' }; overview.insertAdjacentElement('afterend', button); return () => button.remove() }, [details, item?.overview])
  useEffect(() => { if (!playing) return; const rating = contentRating(item?.certification_br || item?.certification) || contentRating(item?.certification_us); const player = document.querySelector('.vod-stage .watch-player'); const video = player?.querySelector('video'); if (!rating || !player || !video) return; let timer; const show = () => { player.querySelector('.player-content-rating')?.remove(); const notice = contentRatingNode(rating); notice.classList.add('player-content-rating'); player.append(notice); timer = window.setTimeout(() => notice.remove(), 3000) }; video.addEventListener('playing', show, { once: true }); if (!video.paused && video.currentTime > 0) show(); return () => { video.removeEventListener('playing', show); window.clearTimeout(timer); player.querySelector('.player-content-rating')?.remove() } }, [playing, item?.certification, item?.certification_br, item?.certification_us])
  useEffect(() => { if (!playing) return; const back = document.querySelector('.media-details-page .media-back'); if (!back) return; const closePlayer = event => { event.preventDefault(); event.stopPropagation(); setPlaying(null) }; back.addEventListener('click', closePlayer, true); return () => back.removeEventListener('click', closePlayer, true) }, [playing])
  if (!selected) return <TizenShell account={account} section={section} setSection={setSection} logout={logout} backdrop={hero?.backdrop_large_url || hero?.backdrop_url || ''}>
    {hero ? <section className="media-hero catalog-banner" onMouseEnter={() => pause(true)} onMouseLeave={() => pause(false)}>
      <button className="banner-open" onClick={() => chooseTitle(hero)}><CatalogLogo key={titleKey(hero)} item={hero}/></button>
      <span>{hero.overview}</span>
      <div className="banner-nav">{banners.map((entry,i) => <button key={titleKey(entry)} aria-label={mediaTitle(entry)} aria-pressed={entry === hero} onClick={() => setSlide(i)} />)}</div>
    </section> : <p role="status">{!pending ? 'Nenhum título disponível nesta seleção.' : type === 'kids' ? 'Buscando animações com classificação confirmada…' : 'Carregando catálogo…'}</p>}
    <div className="media-rows">{collections.map(([name,items]) => <section key={name}><h2>{name.replaceAll('_',' ')}</h2>
      <div>{items.map(entry => <MediaCard item={entry} key={titleKey(entry)} onOpen={chooseTitle}/>)}</div>
    </section>)}</div>
  </TizenShell>
  if (!details) return <TizenShell account={account} section={section} setSection={setSection} logout={logout} backdrop={backdrop}><div className="media-details-loading"><div className="player-spinner" /><span>Carregando detalhes…</span></div></TizenShell>
  const primarySeason = Number(resume?.season_number || season); const primaryEpisode = Number(resume?.episode_number || episodes[0]?.episode_number || 1); const nextSeason = (item?.seasons || []).map(s => Number(s.season_number)).filter(n => n > Number(playing?.season)).sort((a,b)=>a-b)[0]
  const nextEpisode = kind === 'tv' && playing && Number(playing.season) === season
    ? episodes.filter(e => Number(e.season_number || season) === season && Number(e.episode_number) > Number(playing.episode))
        .sort((a,b)=>a.episode_number-b.episode_number)[0] || (nextSeason ? {season_number: nextSeason, episode_number: 1} : null)
    : null
  const meta = [String(item.release_date || item.first_air_date || '').slice(0, 4), kind === 'tv' && item.number_of_seasons ? `${item.number_of_seasons} temporadas` : '', mediaDuration(item.runtime)].filter(Boolean).join(' • ')
  return <TizenShell account={account} section={section} setSection={setSection} logout={logout} backdrop={backdrop}><section className="media-details-page" style={{ '--video-ambient': ambient }}><button className="media-back" onClick={() => { setSelected(null); setPlaying(null) }}>← Voltar</button><header className="media-details-hero">{logo ? <img src={logo} alt={title} /> : <h2>{title}</h2>}<div className="media-meta">{meta}{item.certification && <b>{item.certification}</b>}</div><div className="media-ratings">{(ratings.imdb || item.imdb_rating || item.vote_average) && <strong>IMDb {Number(ratings.imdb || item.imdb_rating || item.vote_average).toLocaleString('pt-BR', { maximumFractionDigits: 1 })}</strong>}{ratings.metacritic != null && <strong className="metacritic">Metacritic {Math.round(ratings.metacritic)}</strong>}</div><p>{item.overview || 'Sinopse indisponível.'}</p><div className="media-actions"><button className="media-play" onClick={() => open(kind === 'tv' ? primarySeason : 0, kind === 'tv' ? primaryEpisode : 0)}><svg className="details-play-icon" width="20" height="20" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path fill="currentColor" d="M5 4.8a1.8 1.8 0 0 1 2.72-1.55l12.1 7.2a1.8 1.8 0 0 1 0 3.1l-12.1 7.2A1.8 1.8 0 0 1 5 19.2Z"/></svg>{resume ? 'Continuar assistindo' : 'Assistir'}</button><button className={favorite ? 'media-favorite active' : 'media-favorite'} onClick={setFavorite}><Heart filled={favorite} />{favorite ? 'Favoritado' : 'Favoritar'}</button></div></header>{playing && historyReady === false && <p role="status">Carregando progresso…</p>}{playing && historyReady === null && <button type="button" onClick={() => retryHistory(n => n + 1)}>Não foi possível carregar o progresso. Tentar novamente</button>}{playing && historyReady && <VodPlayer key={mediaProgressKey(kind,item.id,playing.season,playing.episode)} item={item} mediaType={kind} season={playing.season} episode={playing.episode} token={token} onAmbientChange={setAmbient} onProgress={saveProgress} resumePosition={progressFor(playing.season, playing.episode)?.completed_at ? 0 : progressFor(playing.season, playing.episode)?.position_seconds || 0} nextEpisode={nextEpisode} onNextEpisode={() => { if (nextEpisode) { const target = Number(nextEpisode.season_number || season); setSeason(target); open(target, Number(nextEpisode.episode_number)) } }} />}<div className="media-details-content">{kind === 'tv' && <section><h3>Temporadas</h3><div className="season-tabs">{(item.seasons || []).filter(entry => Number(entry.season_number) > 0).map(entry => <button className={Number(entry.season_number) === season ? 'active' : ''} key={entry.season_number} onClick={() => setSeason(Number(entry.season_number))}>T{entry.season_number}</button>)}</div><h3>Episódios</h3><div className="episode-list">{displayEpisodes.map(entry => { const seen = progressFor(entry.season_number || season, entry.episode_number); const ratio = seen?.duration_seconds ? Math.min(100, Number(seen.position_seconds) / Number(seen.duration_seconds) * 100) : 0; const watched = Boolean(seen?.completed_at || seen?.completed === true || ratio >= 100); return <button disabled={episodesLoading} className={watched ? 'completed' : ''} key={entry.episode_number} onClick={() => open(Number(entry.season_number || season), Number(entry.episode_number))}>{entry.still_url && <img src={entry.still_url} alt="" />}<span><b>T{entry.season_number || season} E{entry.episode_number} · {entry.name || 'Episódio'}</b><small>{entry.overview || entry.air_date || ''}</small>{watched ? <strong className="episode-watched">ASSISTIDO</strong> : ratio > 0 && <i><u style={{ width: `${ratio}%` }} /></i>}</span></button> })}</div></section>}<section><h3>Elenco</h3><div className="cast-list">{(item.cast || []).map(person => <article key={`${person.name}-${person.character}`}><img src={person.profile_url || person.profile_path || ''} alt="" /><b>{person.name}</b><small>{person.character}</small></article>)}</div></section><section className="media-info"><h3>Informações</h3><p>{(item.genres || []).map(entry => entry.name).join(' • ')}</p>{item.original_title && item.original_title !== title && <p>Título original: {item.original_title}</p>}<p>{item.imdb_id ? `IMDb: ${item.imdb_id}` : 'Metadados: TMDB'}</p><p>Legendas, áudio e qualidade dependem da fonte selecionada no player.</p></section>{type !== 'kids' && (item.similar_titles || []).length > 0 && <section><h3>Títulos semelhantes</h3><div className="media-related">{item.similar_titles.map(entry => <MediaCard item={entry} key={entry.id} onOpen={chooseTitle} />)}</div></section>}</div></section></TizenShell>
}

export function SearchWorkspace({ account, logout, channels, sports, suggestionCatalog, section, setSection, onOpenChannel, onOpenMedia, onOpenSport }) {
  const [query, setQuery] = useState(''); const [remote, setRemote] = useState([]); const [loading, setLoading] = useState(false); const [searchNow, setSearchNow] = useState(null); const tmdbCache = useRef(new Map()); const normalized = clean(query); const suggestionKey = compactKey; const suggestions = normalized.length >= 3 && suggestionKey(normalized) ? suggestionCatalog.filter(({ term }) => suggestionKey(term).includes(suggestionKey(normalized))).slice(0, 8) : []
  useEffect(() => { if (normalized.length < 3) { setRemote([]); setLoading(false); return } const controller = new AbortController(); const canonical = suggestions.find(s => compactKey(s.term) === compactKey(normalized))?.term || normalized; const cacheKey = canonical; const cached = tmdbCache.current.get(cacheKey); const immediate = searchNow?.term === normalized; setRemote(cached || []); if (cached) { setLoading(false); return () => controller.abort() } setLoading(true); const timer = window.setTimeout(() => { fetch(`${API}/search_tmdb.php?query=${encodeURIComponent(canonical)}&page=1`, { signal: controller.signal }).then(response => response.ok ? response.json() : { results: [] }).then(data => { const results = Array.isArray(data.results) ? data.results : []; tmdbCache.current.set(cacheKey, results); setRemote(results) }).catch(() => setRemote([])).finally(() => setLoading(false)) }, immediate ? 0 : 5000); return () => { window.clearTimeout(timer); controller.abort() } }, [normalized, searchNow, suggestionCatalog])
  const media = useMemo(() => ({ Filmes: remote.filter(item => (item.media_type || item.mediaType) !== 'tv'), Séries: remote.filter(item => (item.media_type || item.mediaType) === 'tv') }), [remote]); const searchable = item => [item.name, item.title, item.homeTeam, item.awayTeam, item.leagueName, item.sportCategory, item.category].filter(Boolean).join(' '); const byRank = list => { const unique = new Map(); list.filter(item => rank(normalized, searchable(item)) < 99).forEach(item => { const key = `${item.media_type || item.mediaType || ''}:${item.imdb_id || item.imdbId || item.id || item.title || item.name}`; if (!unique.has(key)) unique.set(key, item) }); return [...unique.values()].sort((a, b) => rank(normalized, searchable(a)) - rank(normalized, searchable(b))) }
  const sportCard = match => <button onClick={() => onOpenSport?.(match)} className="tizen-sport-card search-sport-card" style={match.backgroundUrl ? { backgroundImage: `linear-gradient(0deg, rgba(3,7,16,.9), rgba(3,7,16,.12)),url(${match.backgroundUrl})` } : undefined}><div><span className={match.isLive ? 'red-live' : ''}>{match.isLive ? '● AO VIVO' : match.timeStr || 'EM BREVE'}</span><small>{match.leagueName || match.sportCategory}</small></div><main><figure>{match.homeBadgeUrl && <img src={match.homeBadgeUrl} alt="" />}<b>{match.homeTeam}</b></figure><i>×</i><figure>{match.awayBadgeUrl && <img src={match.awayBadgeUrl} alt="" />}<b>{match.awayTeam}</b></figure></main></button>
  const chooseSuggestion = term => { setQuery(term); setSearchNow({ term, id: Date.now() }) }
  return <TizenShell account={account} section={section} setSection={setSection} logout={logout}><section className="watch-search"><label><span>⌕</span><input autoFocus value={query} onChange={event => setQuery(event.target.value)} placeholder="Digite ao menos 3 caracteres" /></label>{normalized.length > 0 && normalized.length < 3 && <p className="search-hint">Digite pelo menos 3 caracteres para buscar.</p>}{normalized.length >= 3 && <>{suggestions.length > 0 && <div className="search-suggestions" role="listbox">{suggestions.map(({ term }) => <button key={term} type="button" onClick={() => chooseSuggestion(term)}><span>{term}</span></button>)}</div>}<div className="search-results"><ResultGroup title="Canais de TV" items={byRank(channels)} render={channel => <button onClick={() => onOpenChannel(channel)}>{channel.logo && <img src={channel.logo} alt="" />}<b>{channel.name}</b><small>{channel.category || 'TV ao vivo'}</small></button>} /><ResultGroup title="Esportes" items={byRank(sports)} render={sportCard} />{loading && <div className="search-wait"><i className="player-spinner" /><span>Carregando filmes e séries…</span></div>}{Object.entries(media).map(([title, items]) => <ResultGroup key={title} title={title} items={byRank(items)} render={item => <MediaCard item={item} onOpen={onOpenMedia} />} />)}</div></>}</section></TizenShell>
}
function ResultGroup({ title, items, render }) { return items.length ? <section><h2>{title}</h2><div>{items.slice(0, 16).map((item, index) => <span key={item.id || item.name || index}>{render(item)}</span>)}</div></section> : null }

export function FavoritesWorkspace({ account, token, logout, favorites, catalog, section, setSection, onOpenChannel, onOpenMedia, toggleChannelFavorite }) {
  const [state, setState] = useState({ favorites: [], progress: [] })
  const [resolvedMedia, setResolvedMedia] = useState({})
  useEffect(() => {
    const controller = new AbortController()
    fetch(`${API}/watch_media_state.php`, { headers: { Authorization: `Bearer ${token}` }, signal: controller.signal })
      .then(response => response.ok ? response.json() : null)
      .then(data => { const saved = data?.state || data; if (data?.success) setState({ favorites: saved.favorites || [], progress: saved.progress || [] }) })
      .catch(() => {})
    return () => controller.abort()
  }, [token])
  const allMedia = useMemo(() => [...Object.values(catalog?.movies || {}).flat(), ...Object.values(catalog?.series || {}).flat()], [catalog])
  const mediaKey = row => `${row.media_type}-${row.tmdb_id}`
  const findMedia = row => {
    const item = allMedia.find(candidate => Number(candidate.id) === Number(row.tmdb_id) && mediaKind(candidate) === row.media_type) || resolvedMedia[mediaKey(row)]
    return item ? { ...item, media_type: row.media_type || item.media_type } : null
  }
  useEffect(() => {
    const controller = new AbortController()
    const rows = [...state.favorites, ...state.progress]
      .filter((row, index, list) => list.findIndex(entry => mediaKey(entry) === mediaKey(row)) === index)
      .filter(row => !findMedia(row))
    Promise.all(rows.map(row => fetch(`${API}/get_media_details.php?id=${encodeURIComponent(row.tmdb_id)}&type=${encodeURIComponent(row.media_type)}`, { signal: controller.signal })
      .then(response => response.ok ? response.json() : null)
      .then(data => data?.item ? [mediaKey(row), data.item] : null)
      .catch(() => null))).then(items => {
        if (!controller.signal.aborted) setResolvedMedia(current => ({ ...current, ...Object.fromEntries(items.filter(Boolean)) }))
      })
    return () => controller.abort()
  }, [state, allMedia])
  const card = (row, progress = null) => {
    const item = findMedia(row)
    if (!item) return null
    if (!progress) return <MediaCard key={mediaKey(row)} item={item} onOpen={value => onOpenMedia({ ...value, media_type: row.media_type || value.media_type })} showRating={false} />
    const ratio = progress?.duration_seconds ? Math.min(100, Number(progress.position_seconds || 0) / Number(progress.duration_seconds) * 100) : 0
    const remaining = progress?.duration_seconds ? Math.max(0, Math.ceil((Number(progress.duration_seconds) - Number(progress.position_seconds || 0)) / 60)) : null
    const episode = row.media_type === 'tv' && progress ? `T${progress.season_number} E${progress.episode_number} · ` : ''
    const progressLabel = episode && Number(progress.position_seconds) === 0 ? `Próximo episódio · T${progress.season_number} E${progress.episode_number} · Começar` : `${episode}${remaining !== null ? `Faltam ${remaining} min` : 'Continuar assistindo'}`
    const poster = item.poster_thumb_url || item.poster_url || item.poster_path || ''
    return <button type="button" className="favorites-media-card" key={`${mediaKey(row)}-${progress?.season_number || ''}-${progress?.episode_number || ''}`} onClick={() => onOpenMedia({ ...item, media_type: row.media_type || item.media_type, resume_progress: progress })}>{poster && <img src={poster} alt="" />}<b title={mediaTitle(item)}>{mediaTitle(item)}</b><small>{progress ? progressLabel : row.media_type === 'tv' ? 'Série' : 'Filme'}</small>{progress && <span className="favorites-progress"><i style={{ width: `${ratio}%` }} /></span>}</button>
  }
  const [editing, setEditing] = useState(false)
  // A API e as atualizações locais entregam o registro mais recente primeiro.
  const seen = new Set()
  const activeProgress = state.progress.filter(row => {
    const key = mediaKey(row)
    if (seen.has(key)) return false
    seen.add(key)
    return !row.completed_at && (row.media_type === 'tv' ? Number(row.episode_number) > 0 : Number(row.position_seconds) > 0)
  })

  const removeProgress = row => {
    setState(current => ({ ...current, progress: current.progress.filter(item => !(item.media_type === row.media_type && Number(item.tmdb_id) === Number(row.tmdb_id))) }))
    fetch(`${API}/watch_media_state.php`, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` }, body: JSON.stringify({ action: 'remove_media_progress', media_type: row.media_type, tmdb_id: row.tmdb_id }) }).catch(() => {})
  }
  const removeMediaFavorite = row => {
    setState(current => ({ ...current, favorites: current.favorites.filter(item => mediaKey(item) !== mediaKey(row)) }))
    fetch(`${API}/watch_media_state.php`, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` }, body: JSON.stringify({ action: 'favorite', media_type: row.media_type, tmdb_id: row.tmdb_id, favorite: false }) }).catch(() => {})
  }
  const editable = (node, label, onRemove) => editing ? <div className="favorite-edit-item">{node}<button type="button" className="favorite-remove" onClick={onRemove} aria-label={label}>×</button></div> : node
  return <TizenShell account={account} section={section} setSection={setSection} logout={logout}><section className={`favorites-workspace${editing ? ' is-editing' : ''}`}><header className="favorites-title"><button type="button" className="favorites-edit-button" onClick={() => setEditing(value => !value)} aria-pressed={editing} title={editing ? 'Concluir edição' : 'Editar favoritos'}><Pencil />{editing ? 'Concluir' : 'Editar'}</button></header>{activeProgress.length > 0 && <section><h2>Continuar assistindo</h2><div className="favorites-row">{activeProgress.map(row => editable(card(row, row), `Remover ${mediaTitle(findMedia(row))} do histórico`, () => removeProgress(row)))}</div></section>}<section><h2>Minha Lista</h2>{state.favorites.length ? <div className="favorites-row">{state.favorites.map(row => editable(card(row), `Remover ${mediaTitle(findMedia(row))} da lista`, () => removeMediaFavorite(row)))}</div> : <p>Filmes e séries favoritados aparecerão aqui.</p>}</section><section><h2>Seus canais favoritos</h2>{favorites.length ? <div className="favorites-channel-row">{favorites.map(channel => editable(<button className="favorites-channel-card" key={channel.id} onClick={() => onOpenChannel(channel)}><span>{channel.logo ? <img src={channel.logo} alt="" /> : <b>{channel.name}</b>}</span><b>{channel.name}</b><small>{channel.category || 'TV ao vivo'}</small></button>, `Remover ${channel.name} dos favoritos`, () => toggleChannelFavorite?.(channel)))}</div> : <p>Favorite canais na Home para encontrá-los aqui.</p>}</section></section></TizenShell>
}
