import { useEffect, useMemo, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import Hls from 'hls.js'
import './styles.css'
import './renew.css'
import './tizen-home.css'
import './watch-pages.css'
import './sports-home.css'
import './mobile-tuning.css'
import './home-hero-fix.css'
import './synopsis-mobile.css'
import TizenHome from './tizen-home.jsx'
import { BrandLogo, FavoritesWorkspace, LiveWorkspace, MediaWorkspace, PlatformWorkspace, SearchWorkspace, SportsWorkspace } from './workspace.jsx'
import SettingsWorkspace from './settings-workspace.jsx'
import './account-settings.css'
import './icon-family.css'
import './favorites-media.css'
import './favorites-edit.css'
import './ratings-tuning.css'
import './service-status.css'
import './platform-workspace.css'

const API = (import.meta.env.VITE_MYT_API_BASE || 'https://acodes.pro/mytv_backend/api').replace(/\/$/, '')
const sessionKey = 'mytv_watch_token'
const brandingLogoKey = 'mytv_watch_brand_logo'
async function refreshBranding() {
  const response = await fetch(`${API}/site_branding.php`, { cache: 'no-store' })
  const data = response.ok ? await response.json() : null
  const branding = data?.branding
  if (!branding) return null
  document.title = branding.site_title || branding.app_name || 'MyTV'
  const description = document.querySelector('meta[name="description"]')
  if (description && branding.seo_description) description.content = branding.seo_description
  const favicon = branding.watch_icon_url || branding.favicon_url
  if (favicon) {
    let icon = document.querySelector('link[rel="icon"]')
    if (!icon) { icon = document.createElement('link'); icon.rel = 'icon'; document.head.append(icon) }
    icon.href = `${favicon}${favicon.includes('?') ? '&' : '?'}v=${encodeURIComponent(branding.cache_bust || Date.now())}`
  }
  const logo = branding.watch_logo_url || branding.logo_url
  if (logo) {
    const source = `${logo}${logo.includes('?') ? '&' : '?'}v=${encodeURIComponent(branding.cache_bust || Date.now())}`
    sessionStorage.setItem(brandingLogoKey, source)
    window.dispatchEvent(new CustomEvent('mytv-branding-ready', { detail: { src: source } }))
  }
  return branding
}
const icon = value => ({ home: '⌂', live: '◉', movie: '▷', sport: '◌', search: '⌕', logout: '↗', play: '▶', lock: '⌁' }[value] || '•')

async function request(body, token) {
  const response = await fetch(`${API}/site_account.php`, { method: 'POST', headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) }, body: JSON.stringify(body) })
  const data = await response.json().catch(() => ({}))
  if (!response.ok || !data.success) throw new Error(data.message || 'Não foi possível concluir agora.')
  return data
}

function Logo() { return <a className="brand" href="https://mytvapp.com.br"><BrandLogo /><span>WATCH</span></a> }
function ErrorLine({ message }) { return message ? <div className="form-error">{message}</div> : null }

function LegacyLogin({ onToken }) {
  const [id, setId] = useState(''); const [step, setStep] = useState('id'); const [lookup, setLookup] = useState(null)
  const [password, setPassword] = useState(''); const [name, setName] = useState(''); const [email, setEmail] = useState(''); const [phone, setPhone] = useState('')
  const [loading, setLoading] = useState(false); const [error, setError] = useState('')
  const run = async callback => { setError(''); setLoading(true); try { await callback() } catch (reason) { setError(reason.message) } finally { setLoading(false) } }
  const reset = () => { setStep('id'); setLookup(null); setPassword(''); setError('') }
  const identify = event => { event.preventDefault(); run(async () => { const data = await request({ action: 'lookup', account_id: id }); setLookup(data); setStep(data.needs_completion ? 'profile' : 'password') }) }
  const login = event => { event.preventDefault(); run(async () => { const data = await request({ action: 'login', account_id: id, password }); onToken(data.token) }) }
  const complete = event => { event.preventDefault(); run(async () => { const payload = { action: 'complete_profile', account_id: id, name, email, phone }; if (lookup?.has_password) payload.current_password = password; else payload.password = password; const data = await request(payload); onToken(data.token) }) }
  const title = step === 'id' ? 'Como você quer entrar?' : step === 'password' ? 'Confirme sua senha' : lookup?.has_password ? 'Complete seu cadastro' : 'Crie sua senha'
  const description = step === 'id' ? 'Use seu ID MyTV ou o e-mail cadastrado. IDs com ou sem # são reconhecidos.' : step === 'profile' ? 'Complete seus dados para continuar assistindo.' : 'Use sua senha para continuar.'
  return <main className="auth-shell"><section className="auth-copy"><Logo /><p className="eyebrow">MYTV NO NAVEGADOR</p><h1>A sua tela.<br /><em>Onde você estiver.</em></h1><p>Entre com o mesmo ID da sua TV. Pediremos somente os dados necessários para concluir seu acesso.</p><div className="auth-orbs" /></section><section className="login-card"><span className="lock">{icon('lock')}</span><h2>{title}</h2><p>{description}</p>{step === 'id' && <form onSubmit={identify}><label>ID MyTV<input value={id} onChange={event => setId(event.target.value.replace(/\D/g, ''))} inputMode="numeric" placeholder="Ex.: 12345678" autoFocus /></label><ErrorLine message={error} /><button className="primary full" disabled={loading}>{loading ? 'Verificando…' : 'Avançar'}</button></form>}{step === 'password' && <form onSubmit={login}><label>Senha<input value={password} onChange={event => setPassword(event.target.value)} type="password" placeholder="Sua senha" autoFocus /></label><ErrorLine message={error} /><button className="primary full" disabled={loading}>{loading ? 'Entrando…' : 'Entrar e assistir'}</button><button className="outline full" type="button" onClick={reset}>Usar outro ID</button></form>}{step === 'profile' && <form onSubmit={complete}>{lookup?.has_password && <label>Senha atual<input value={password} onChange={event => setPassword(event.target.value)} type="password" placeholder="Confirme para continuar" autoFocus /></label>}<label>Nome completo<input value={name} onChange={event => setName(event.target.value)} placeholder="Como podemos chamar você?" autoFocus={!lookup?.has_password} /></label><label>E-mail<input value={email} onChange={event => setEmail(event.target.value)} type="email" placeholder="voce@email.com" /></label><label>Telefone com DDD<input value={phone} onChange={event => setPhone(event.target.value)} inputMode="tel" placeholder="(00) 00000-0000" /></label>{!lookup?.has_password && <label>Crie uma senha<input value={password} onChange={event => setPassword(event.target.value)} type="password" placeholder="Pelo menos 8 caracteres" /></label>}<ErrorLine message={error} /><button className="primary full" disabled={loading}>{loading ? 'Salvando…' : 'Concluir e assistir'}</button><button className="outline full" type="button" onClick={reset}>Usar outro ID</button></form>}<div className="auth-links"><a href="https://mytvapp.com.br/teste/">Criar ID grátis</a></div></section></main>
}

function Login({ onToken }) {
  const [identity, setIdentity] = useState(''); const [step, setStep] = useState('identity'); const [lookup, setLookup] = useState(null)
  const [password, setPassword] = useState(''); const [name, setName] = useState(''); const [email, setEmail] = useState(''); const [phone, setPhone] = useState('')
  const [loading, setLoading] = useState(false); const [error, setError] = useState('')
  const run = async work => { setError(''); setLoading(true); try { await work() } catch (reason) { setError(reason.message) } finally { setLoading(false) } }
  const reset = () => { setStep('identity'); setLookup(null); setPassword(''); setError('') }
  const identify = event => { event.preventDefault(); run(async () => { const data = await request({ action: 'lookup', account_id: identity }); setLookup(data); setStep(data.needs_completion ? 'profile' : 'password') }) }
  const signIn = event => { event.preventDefault(); run(async () => { const data = await request({ action: 'login', account_id: identity, password }); onToken(data.token) }) }
  const complete = event => { event.preventDefault(); run(async () => { const payload = { action: 'complete_profile', account_id: identity, name, email, phone }; if (lookup?.has_password) payload.current_password = password; else payload.password = password; const data = await request(payload); onToken(data.token) }) }
  return <main className="auth-shell"><section className="auth-copy"><Logo /><p className="eyebrow">MYTV NO NAVEGADOR</p><h1>A sua tela.<br /><em>Onde você estiver.</em></h1><p>Entre usando seu ID MyTV ou e-mail. Pediremos somente os dados necessários para concluir seu acesso.</p><div className="auth-orbs" /></section><section className="login-card"><span className="lock">{icon('lock')}</span><h2>{step === 'identity' ? 'Como você quer entrar?' : step === 'password' ? 'Confirme sua senha' : lookup?.has_password ? 'Complete seu cadastro' : 'Crie sua senha'}</h2><p>{step === 'identity' ? 'Use seu ID MyTV ou o e-mail cadastrado. IDs com ou sem # são reconhecidos.' : step === 'profile' ? 'Complete seus dados para continuar assistindo.' : 'Use sua senha para continuar.'}</p>{step === 'identity' && <form onSubmit={identify}><label>ID MyTV ou e-mail<input name="username" value={identity} onChange={event => setIdentity(event.target.value)} placeholder="Ex.: #12345678 ou voce@email.com" autoCapitalize="none" autoCorrect="off" autoComplete="username" autoFocus /></label><ErrorLine message={error} /><button className="primary full" disabled={loading}>{loading ? 'Verificando…' : 'Avançar'}</button></form>}{step === 'password' && <form onSubmit={signIn}><label>Senha<input name="password" value={password} onChange={event => setPassword(event.target.value)} type="password" placeholder="Sua senha" autoComplete="current-password" autoFocus /></label><ErrorLine message={error} /><button className="primary full" disabled={loading}>{loading ? 'Entrando…' : 'Entrar e assistir'}</button><button className="outline full" type="button" onClick={reset}>Usar outro ID ou e-mail</button></form>}{step === 'profile' && <form onSubmit={complete}>{lookup?.has_password && <label>Senha atual<input name="password" value={password} onChange={event => setPassword(event.target.value)} type="password" placeholder="Confirme para continuar" autoComplete="current-password" autoFocus /></label>}<label>Nome completo<input name="name" value={name} onChange={event => setName(event.target.value)} placeholder="Como podemos chamar você?" autoComplete="name" autoFocus={!lookup?.has_password} /></label><label>E-mail<input name="email" value={email} onChange={event => setEmail(event.target.value)} type="email" placeholder="voce@email.com" autoComplete="email" /></label><label>Telefone com DDD<input name="tel" value={phone} onChange={event => setPhone(event.target.value)} inputMode="tel" placeholder="(00) 00000-0000" autoComplete="tel" /></label>{!lookup?.has_password && <label>Crie sua senha<input name="new-password" value={password} onChange={event => setPassword(event.target.value)} type="password" placeholder="Pelo menos 8 caracteres" autoComplete="new-password" /></label>}<ErrorLine message={error} /><button className="primary full" disabled={loading}>{loading ? 'Salvando…' : 'Concluir e assistir'}</button><button className="outline full" type="button" onClick={reset}>Usar outro ID ou e-mail</button></form>}<div className="auth-links"><a href="https://mytvapp.com.br/teste/">Criar ID grátis</a></div></section></main>
}

function Player({ channel, onClose }) {
  const ref = useRef(null); const [message, setMessage] = useState('Preparando transmissão…'); const [sourceIndex, setSourceIndex] = useState(0)
  useEffect(() => { setSourceIndex(0); setMessage('Preparando transmissão…') }, [channel])
  useEffect(() => { const sources = (channel?.streams || []).filter(source => source?.url && source.is_working !== false); const source = sources[sourceIndex]; const video = ref.current; if (!source || !video) { setMessage('Nenhuma fonte online está disponível para este canal.'); return undefined }; let hls; let settled = false; const tryNext = () => { if (settled) return; settled = true; if (sourceIndex + 1 < sources.length) { setMessage(`Tentando outra fonte (${sourceIndex + 2}/${sources.length})…`); setSourceIndex(index => index + 1) } else setMessage('Não foi possível iniciar esta transmissão agora.') }; const started = () => { if (settled) return; settled = true; setMessage(''); video.play().catch(() => {}) }; if (Hls.isSupported()) { hls = new Hls({ xhrSetup: xhr => Object.entries(source.headers || {}).forEach(([key, value]) => xhr.setRequestHeader(key, value)) }); hls.loadSource(source.url); hls.attachMedia(video); hls.on(Hls.Events.MANIFEST_PARSED, started); hls.on(Hls.Events.ERROR, (_, data) => { if (data.fatal) tryNext() }) } else if (video.canPlayType('application/vnd.apple.mpegurl')) { video.src = source.url; video.onloadedmetadata = started; video.onerror = tryNext } else tryNext(); return () => { hls?.destroy(); video.pause(); video.onerror = null } }, [channel, sourceIndex])
  return <div className="player-modal"><button className="player-close" onClick={onClose}>× Fechar</button><div className="player-frame"><video ref={ref} controls playsInline />{message && <div className="player-message">{message}</div>}</div><div className="player-meta"><div><span className="live-tag">● AO VIVO</span><h2>{channel.name}</h2></div><button className="outline" onClick={onClose}>Voltar aos canais</button></div></div>
}

function LegacyWatch({ token, account, logout }) {
  const [section, setSection] = useState('home'); const [channels, setChannels] = useState([]); const [serverCategories, setServerCategories] = useState([]); const [home, setHome] = useState(null); const [heroIndex, setHeroIndex] = useState(0); const [loading, setLoading] = useState(true); const [error, setError] = useState(''); const [selected, setSelected] = useState(null); const [query, setQuery] = useState(''); const [category, setCategory] = useState('Todos'); const [sports, setSports] = useState([]); const [catalogData, setCatalogData] = useState(null); const [favorites, setFavorites] = useState(() => { try { return JSON.parse(localStorage.getItem(`mytv_watch_favorites_${account.id}`) || '[]') } catch { return [] } })
  const [sectionLoading, setSectionLoading] = useState(false)
  const transitionTimer = useRef(null)
  useEffect(() => () => window.clearTimeout(transitionTimer.current), [])
  const showSectionLoading = () => { setSectionLoading(true); window.clearTimeout(transitionTimer.current); transitionTimer.current = window.setTimeout(() => setSectionLoading(false), 650) }
  useEffect(() => { const controller = new AbortController(); fetch(`${API}/live_tv.php`, { headers: { Authorization: `Bearer ${token}` }, signal: controller.signal }).then(response => response.ok ? response.json() : response.json().then(data => Promise.reject(new Error(data.message || 'Não foi possível carregar os canais.')))).then(data => { const list = Array.isArray(data.channels) ? data.channels.map(channel => ({ ...channel, categories: Array.from(new Set([...(channel.categories || []), channel.category, ...(channel.genres || [])].filter(Boolean))) })) : []; setChannels(list); setServerCategories(Array.isArray(data.categories) ? data.categories : []) }).catch(reason => { if (reason.name !== 'AbortError') setError(reason.message) }).finally(() => setLoading(false)); return () => controller.abort() }, [token])
  useEffect(() => { const controller = new AbortController(); fetch(`${API}/home.php?platform=tizen`, { signal: controller.signal }).then(response => response.ok ? response.json() : null).then(data => setHome(data)).catch(() => {}); return () => controller.abort() }, [])
  useEffect(() => { const controller = new AbortController(); fetch(`${API}/get_sports.php`, { signal: controller.signal }).then(response => response.ok ? response.json() : []).then(data => setSports(Array.isArray(data) ? data : [])).catch(() => {}); return () => controller.abort() }, [])
  useEffect(() => { const controller = new AbortController(); fetch(`${API}/get_tmdb.php`, { signal: controller.signal }).then(response => response.ok ? response.json() : null).then(setCatalogData).catch(() => {}); return () => controller.abort() }, [])
  useEffect(() => { const total = home?.heroes?.length || 0; if (total < 2) return undefined; const timer = window.setInterval(() => setHeroIndex(index => (index + 1) % total), 8000); return () => window.clearInterval(timer) }, [home])
  useEffect(() => { const verify = () => request({ action: 'me' }, token).catch(logout); const timer = window.setInterval(verify, 45000); window.addEventListener('focus', verify); return () => { window.clearInterval(timer); window.removeEventListener('focus', verify) } }, [token, logout])
  const categories = useMemo(() => ['Todos', ...new Set([...serverCategories, ...channels.flatMap(item => item.categories || [])])], [channels, serverCategories])
  const visible = useMemo(() => channels.filter(item => (category === 'Todos' || (item.categories || []).includes(category)) && item.name.toLocaleLowerCase('pt-BR').includes(query.toLocaleLowerCase('pt-BR'))), [channels, category, query])
  useEffect(() => {
    const controller = new AbortController()
    fetch(`${API}/watch_media_state.php`, { headers: { Authorization: `Bearer ${token}` }, signal: controller.signal })
      .then(response => response.ok ? response.json() : null)
      .then(data => {
        const ids = (data?.state || data)?.channel_favorites
        if (!Array.isArray(ids) || controller.signal.aborted) return
        const favoriteIds = ids.map(item => typeof item === 'object' ? item.channel_id : item)
        setFavorites(channels.filter(channel => favoriteIds.some(id => String(id) === String(channel.id))))
      }).catch(() => {})
    return () => controller.abort()
  }, [token, channels])
  const toggleFavorite = channel => setFavorites(current => {
    const exists = current.some(item => String(item.id) === String(channel.id))
    const next = exists ? current.filter(item => String(item.id) !== String(channel.id)) : [channel, ...current]
    localStorage.setItem(`mytv_watch_favorites_${account.id}`, JSON.stringify(next))
    fetch(`${API}/watch_media_state.php`, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` }, body: JSON.stringify({ action: 'channel_favorite', channel_id: channel.id, favorite: !exists }) }).catch(() => {})
    return next
  })
  const openSiteAccount = async () => { try { const handoff = await request({ action: 'create_handoff', target: 'site' }, token); location.assign(`https://mytvapp.com.br/minha-conta?handoff=${encodeURIComponent(handoff.ticket)}`) } catch { location.assign('https://mytvapp.com.br/minha-conta') } }
  if (section === 'home') return <><TizenHome account={account} home={home} channels={channels} categories={categories} activeCategory={category} heroIndex={heroIndex} setHeroIndex={setHeroIndex} setSection={navigate} setCategory={setCategory} setSelected={setSelected} favorites={favorites} toggleFavorite={toggleFavorite} logout={logout} token={token} />{selected && <Player channel={selected} onClose={() => setSelected(null)} />}</>
  const nav = [['home', 'Início'], ['favorite', 'Favoritos'], ['sport', 'Esportes'], ['live', 'TV ao vivo'], ['movie', 'Filmes'], ['series', 'Séries'], ['settings', 'Configurações']]
  const title = { live: 'TV ao vivo', favorite: 'Favoritos', sport: 'Esportes', movie: 'Filmes', series: 'Séries', settings: 'Configurações' }[section]
  const mediaCollections = Object.entries(section === 'series' ? catalogData?.series || {} : catalogData?.movies || {})
  return <main className="watch-shell"><aside className="sidebar"><Logo /><nav>{nav.map(([key, label]) => <button key={key} className={section === key ? 'active' : ''} onClick={() => setSection(key)}><span>{icon(key)}</span><b>{label}</b></button>)}</nav><button className="logout" onClick={logout}>{icon('logout')} Sair</button></aside><section className="watch-content"><header className="watch-header"><div><p className="eyebrow">MYTV WATCH</p><h1>{title}</h1></div><div className="user-chip"><span>{(account.name || 'M').slice(0, 1)}</span><div><b>{account.name || `ID ${account.id}`}</b><small>Sua conta está ativa</small></div></div></header>{section === 'live' && <><div className="toolbar"><label>{icon('search')}<input value={query} onChange={event => setQuery(event.target.value)} placeholder="Buscar canal" /></label></div><div className="category-strip">{categories.map(item => <button key={item} onClick={() => setCategory(item)} className={category === item ? 'active' : ''}>{item}</button>)}</div>{loading && <div className="state">Carregando sua programação…</div>}{error && <div className="state error">{error}</div>}{!loading && !error && <section className="channel-section"><div className="section-label"><h2>{category === 'Todos' ? 'Todos os canais' : category}</h2><span>{visible.length} canais</span></div><div className="channel-grid">{visible.map(channel => <button className="channel-card" key={channel.id} onClick={() => setSelected(channel)}>{channel.logo ? <img src={channel.logo} alt={channel.name} /> : <strong>{channel.name}</strong>}<div className="channel-hover"><span>{icon('play')}</span><b>Assistir</b></div></button>)}</div></section>}</>}{section === 'favorite' && <section className="channel-section"><div className="section-label"><h2>Seus canais favoritos</h2><span>{favorites.length} canais</span></div>{favorites.length ? <div className="channel-grid">{favorites.map(channel => <button className="channel-card" key={channel.id} onClick={() => setSelected(channel)}>{channel.logo ? <img src={channel.logo} alt={channel.name} /> : <strong>{channel.name}</strong>}<div className="channel-hover"><span>{icon('play')}</span><b>Assistir</b></div></button>)}</div> : <div className="state">Passe o mouse em um canal na Home e use o coração para favoritá-lo.</div>}</section>}{section === 'sport' && <section className="sports-watch-grid">{sports.length ? sports.map(event => <button key={event.id} className="sports-watch-card" onClick={() => event.broadcastChannelId && setSection('live')} style={event.backgroundUrl ? { backgroundImage: `linear-gradient(0deg, rgba(4,7,17,.88), rgba(4,7,17,.18)), url(${event.backgroundUrl})` } : undefined}><span>{event.isLive ? '● AO VIVO' : event.timeStr || 'EM BREVE'}</span><b>{event.homeTeam} <i>×</i> {event.awayTeam}</b><small>{event.leagueName}</small></button>) : <div className="state">Não há eventos disponíveis no momento.</div>}</section>}{(section === 'movie' || section === 'series') && <div className="media-watch-collections">{mediaCollections.length ? mediaCollections.slice(0, 8).map(([name, items]) => <section key={name}><h2>{name.replaceAll('_', ' ')}</h2><div>{(items || []).slice(0, 18).map(item => <button key={item.id} onClick={() => {}}>{item.poster_url && <img src={item.poster_url} alt={item.title} />}<b>{item.title}</b></button>)}</div></section>) : <div className="state">Carregando catálogo…</div>}</div>}{section === 'settings' && <section className="settings-watch"><article><small>CONTA</small><b>{account.name || `ID ${account.id}`}</b><span>{account.email || 'E-mail não informado'}</span></article><article><small>VENCIMENTO</small><b>{account.expires_at ? new Date(`${account.expires_at}T12:00:00`).toLocaleDateString('pt-BR') : 'Não informado'}</b><span>Gerencie sua assinatura pelo portal MyTV.</span><button className="outline" onClick={openSiteAccount}>Abrir minha conta</button></article></section>}</section>{selected && <Player channel={selected} onClose={() => setSelected(null)} />}</main>
}

function Watch({ token, account, logout, serviceStatus }) {
  const [section, setSection] = useState('home'); const [channels, setChannels] = useState([]); const [serverCategories, setServerCategories] = useState([]); const [home, setHome] = useState(null); const [heroIndex, setHeroIndex] = useState(0); const [category, setCategory] = useState('Todos'); const [selected, setSelected] = useState(null); const [sports, setSports] = useState([]); const [catalog, setCatalog] = useState(null); const [suggestionCatalog, setSuggestionCatalog] = useState([]); const [mediaSelection, setMediaSelection] = useState(null); const [sportSelection, setSportSelection] = useState(null); const [platformHub,setPlatformHub]=useState(null)
  const [favorites, setFavorites] = useState(() => { try { return JSON.parse(localStorage.getItem(`mytv_watch_favorites_${account.id}`) || '[]') } catch { return [] } })
  const [sectionLoading, setSectionLoading] = useState(false)
  const transitionTimer = useRef(null)
  useEffect(() => () => window.clearTimeout(transitionTimer.current), [])
  const showSectionLoading = () => {
    setSectionLoading(true)
    window.clearTimeout(transitionTimer.current)
    transitionTimer.current = window.setTimeout(() => setSectionLoading(false), 650)
  }
  useEffect(() => { const controller = new AbortController(); fetch(`${API}/live_tv.php`, { headers: { Authorization: `Bearer ${token}` }, signal: controller.signal }).then(async response => { const data = await response.json(); if (!response.ok) throw new Error(data.message || 'Não foi possível carregar os canais.'); return data }).then(data => { setChannels((data.channels || []).map(channel => ({ ...channel, categories: [...new Set([channel.category, ...(channel.categories || []), ...(channel.genres || [])].filter(Boolean))] }))); setServerCategories(data.categories || []) }).catch(console.error); return () => controller.abort() }, [token])
  useEffect(() => { const controller = new AbortController(); fetch(`${API}/home.php?platform=tizen`, { signal: controller.signal }).then(response => response.ok ? response.json() : null).then(setHome).catch(() => {}); return () => controller.abort() }, [])
  useEffect(() => { fetch(`${API}/get_sports.php`).then(response => response.ok ? response.json() : []).then(data => setSports(Array.isArray(data) ? data : [])).catch(() => {}); fetch(`${API}/get_tmdb.php`).then(response => response.ok ? response.json() : null).then(setCatalog).catch(() => {}) }, [])
  useEffect(() => { const controller = new AbortController(); fetch(`${API}/search_suggestions.php`, { signal: controller.signal, cache: 'no-store' }).then(response => response.ok ? response.json() : { suggestions: [] }).then(data => setSuggestionCatalog(Array.isArray(data.suggestions) ? data.suggestions : [])).catch(() => setSuggestionCatalog([])); return () => controller.abort() }, [])
  useEffect(() => { const count = home?.heroes?.length || 0; if (count < 2) return; const timer = window.setInterval(() => setHeroIndex(current => (current + 1) % count), 8000); return () => window.clearInterval(timer) }, [home])
  useEffect(() => { const verify = () => request({ action: 'me' }, token).catch(logout); const timer = window.setInterval(verify, 45000); window.addEventListener('focus', verify); return () => { window.clearInterval(timer); window.removeEventListener('focus', verify) } }, [token, logout])
  const categories = useMemo(() => ['Todos', ...new Set([...serverCategories, ...channels.flatMap(channel => channel.categories || [])].filter(Boolean))], [channels, serverCategories])
  const navigate = (next, { preserveMedia = false } = {}) => {
    if (next !== section) showSectionLoading()
    if ((next === 'movie' || next === 'series') && next !== section && !preserveMedia) setMediaSelection(null)
    if (next === 'sport' && next !== section) setSportSelection(null)
    setSection(next)
  }
  const selectChannel = channel => { setSelected(channel); navigate('live') }
  const openMedia = item => {
    const mediaType = (item?.media_type || item?.mediaType || (item?.name && !item?.title ? 'tv' : 'movie')) === 'tv' ? 'tv' : 'movie'
    setMediaSelection({ ...item, media_type: mediaType })
    navigate(mediaType === 'tv' ? 'series' : 'movie', { preserveMedia: true })
  }
  const openSport = match => { setSportSelection(match); navigate('sport') }
  const toggleFavorite = channel => setFavorites(current => { const has = current.some(item => String(item.id) === String(channel.id)); const next = has ? current.filter(item => String(item.id) !== String(channel.id)) : [channel, ...current]; localStorage.setItem(`mytv_watch_favorites_${account.id}`, JSON.stringify(next)); return next })
  const openSportChannel = id => { const channel = channels.find(item => String(item.id) === String(id)); if (channel) selectChannel(channel); else navigate('live') }
  const withTransition = page => <>{page}{sectionLoading && <div className="watch-route-loading" role="status"><span><i className="player-spinner" /><b>Carregando…</b></span></div>}</>
  if (platformHub) return withTransition(<PlatformWorkspace account={account} logout={logout} section="movie" setSection={navigate} hub={platformHub} onClose={()=>setPlatformHub(null)} onOpenMedia={openMedia} />)
  if (section === 'home') return withTransition(<TizenHome account={account} home={home} channels={channels} sports={sports} categories={categories} activeCategory={category} heroIndex={heroIndex} setHeroIndex={setHeroIndex} setSection={navigate} setCategory={setCategory} setSelected={selectChannel} favorites={favorites} toggleFavorite={toggleFavorite} logout={logout} onOpenPlatform={setPlatformHub} onOpenAlert={openMedia} token={token} />)
  if (section === 'live') return withTransition(<LiveWorkspace account={account} token={token} logout={logout} channels={channels} categories={categories} category={category} setCategory={setCategory} selected={selected} select={selectChannel} section={section} setSection={navigate} toggleFavorite={toggleFavorite} favorites={favorites} />)
  if (section === 'favorite') return withTransition(<FavoritesWorkspace account={account} token={token} logout={logout} favorites={favorites} catalog={catalog} section={section} setSection={navigate} onOpenChannel={selectChannel} onOpenMedia={openMedia} toggleChannelFavorite={toggleFavorite} />)
  if (section === 'sport') return withTransition(<SportsWorkspace key={sportSelection?.id || 'sports'} account={account} token={token} logout={logout} sports={sports} channels={channels} section={section} setSection={navigate} initialMatch={sportSelection} />)
  if (section === 'movie' || section === 'series') return withTransition(<MediaWorkspace key={`${section}-${mediaSelection?.id || 'catalog'}`} account={account} token={token} logout={logout} catalog={catalog} type={section === 'movie' ? 'movies' : 'series'} section={section} setSection={navigate} initialItem={mediaSelection} />)
  if (section === 'search') return withTransition(<SearchWorkspace account={account} logout={logout} channels={channels} sports={sports} suggestionCatalog={suggestionCatalog} section={section} setSection={navigate} onOpenChannel={selectChannel} onOpenMedia={openMedia} onOpenSport={openSport} />)
  return withTransition(<SettingsWorkspace account={account} logout={logout} section="settings" setSection={navigate} serviceStatus={serviceStatus} />)
}

function Renew({ token, logout, overlay = false }) {
  const [plans, setPlans] = useState([]); const [selected, setSelected] = useState(null); const [cpf, setCpf] = useState(''); const [payment, setPayment] = useState(null); const [error, setError] = useState(''); const [loading, setLoading] = useState(false)
  useEffect(() => { fetch(`${API}/get_planos.php`).then(response => response.ok ? response.json() : null).then(data => setPlans(Array.isArray(data?.planos) ? data.planos : [])).catch(() => {}) }, [])
  const generatePix = async event => { event.preventDefault(); setLoading(true); setError(''); try { const data = await request({ action: 'create_pix', plan_id: selected.id, cpf: cpf.replace(/\D/g, '') }, token); setPayment(data.payment) } catch (reason) { setError(reason.message) } finally { setLoading(false) } }
  const price = value => Number(value || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
  const modal = <section className="renew-modal"><span className="lock">⌁</span><p className="eyebrow">ASSINATURA MYTV</p><h1>Sua assinatura venceu.</h1><p>Renove agora para voltar a assistir no Watch, na TV e nos seus dispositivos.</p>{!selected && <div className="renew-plans">{plans.length ? plans.map(plan => <button key={plan.id} onClick={() => setSelected(plan)}><b>{plan.nome}</b><strong>{price(plan.valor)}</strong><small>{plan.descricao || `${plan.prazo_dias} dias de acesso`}</small></button>) : <span>Carregando planos…</span>}</div>}{selected && !payment && <form className="pix-form" onSubmit={generatePix}><button className="plan-back" type="button" onClick={() => setSelected(null)}>Trocar plano</button><h2>{selected.nome} · {price(selected.valor)}</h2><label>CPF do titular<input value={cpf} onChange={event => setCpf(event.target.value)} inputMode="numeric" placeholder="000.000.000-00" autoFocus /></label><ErrorLine message={error} /><button className="primary full" disabled={loading}>{loading ? 'Gerando PIX…' : 'Gerar PIX'}</button></form>}{payment && <div className="pix-result"><h2>PIX gerado</h2>{payment.qr_code_url && <img src={payment.qr_code_url} alt="QR Code PIX" />}<textarea readOnly value={payment.pix_code || ''} /><button className="outline full" onClick={() => navigator.clipboard?.writeText(payment.pix_code || '')}>Copiar código PIX</button><p>Assim que o pagamento for confirmado, seu acesso será liberado automaticamente.</p></div>}<button className="renew-switch" onClick={logout}>Entrar com outra conta</button></section>
  return overlay ? <div className="renew-overlay">{modal}</div> : <main className="renew"><Logo />{modal}</main>
}

function App() {
  const ticket = new URLSearchParams(location.search).get("handoff")
  const [token, setToken] = useState(() => ticket ? "" : localStorage.getItem(sessionKey) || sessionStorage.getItem(sessionKey) || ''); const [account, setAccount] = useState(null); const [state, setState] = useState(token || ticket ? 'checking' : 'login'); const [serviceStatus,setServiceStatus]=useState(null); const [serviceAlert,setServiceAlert]=useState(null)
  useEffect(() => { refreshBranding().catch(() => {}) }, [])
  const logout = () => { localStorage.removeItem(sessionKey); sessionStorage.removeItem(sessionKey); setToken(''); setAccount(null); setState('login') }
  useEffect(() => { if (token && !localStorage.getItem(sessionKey)) { localStorage.setItem(sessionKey, token); sessionStorage.removeItem(sessionKey) } }, [token])
  useEffect(() => {
    if (!ticket) return
    history.replaceState({}, '', '/')
    request({ action:'consume_handoff', ticket }).then(data => {
      localStorage.setItem(sessionKey, data.token)
      setToken(data.token)
      setAccount(data.account)
      setState(data.account.can_watch ? 'watch' : 'renew')
    }).catch(logout)
  }, [])
  useEffect(() => {
    if (!token) return
    let active = true
    Promise.all([request({ action: 'me' }, token), refreshBranding().catch(() => null)])
      .then(([data]) => { if (!active) return; setAccount(data.account); setState(data.account.can_watch ? 'watch' : 'renew') })
      .catch(() => { if (active) logout() })
    return () => { active = false }
  }, [token])
  useEffect(() => { if (!token || !account?.can_watch) return; let active=true; fetch(`${API}/service_status.php`,{cache:'no-store'}).then(response=>response.ok?response.json():null).then(data=>{if(!active||!data?.success)return;setServiceStatus(data);const offline=Object.values(data.services||{}).filter(service=>!service.online);if(offline.length)setServiceAlert(`${offline.map(service=>service.label).join(', ')} ${offline.length===1?'está':'estão'} com funcionamento comprometido${offline.length===1?', pode não estar funcionando corretamente.':'.'}`)}).catch(()=>{});return()=>{active=false} }, [token,account?.can_watch])
  useEffect(() => { if (!serviceAlert) return; const timer=window.setTimeout(()=>setServiceAlert(null),8000); return()=>window.clearTimeout(timer) }, [serviceAlert])
  if (state === 'checking') return <div className="loading-screen watch-entry-loading" role="status" aria-label="Carregando"><i className="player-spinner" /></div>
  if (state === 'renew') return <div className="watch-locked"><Watch token={token} account={account} logout={logout} serviceStatus={serviceStatus} /><Renew token={token} logout={logout} overlay /></div>
  return <>{serviceAlert&&<aside className="service-alert"><b>Aviso de disponibilidade</b><p>{serviceAlert}</p></aside>}{token && account ? <Watch token={token} account={account} logout={logout} serviceStatus={serviceStatus} /> : <Login onToken={value => { localStorage.setItem(sessionKey, value); setToken(value); setState('checking') }} />}</>
}

createRoot(document.getElementById('root')).render(<App />)
