import { useEffect, useMemo, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import Hls from 'hls.js'
import './styles.css'

const API = (import.meta.env.VITE_MYT_API_BASE || 'https://acodes.pro/mytv_backend/api').replace(/\/$/, '')
const sessionKey = 'mytv_watch_token'

const icon = (name) => ({
  home: '⌂', live: '◉', movie: '▷', sport: '◌', search: '⌕', logout: '↗', play: '▶', back: '←', lock: '⌁'
}[name] || '•')

async function accountRequest(body, token) {
  const response = await fetch(`${API}/site_account.php`, {
    method: 'POST', headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) }, body: JSON.stringify(body)
  })
  const payload = await response.json().catch(() => ({}))
  if (!response.ok || !payload.success) throw new Error(payload.message || 'Não foi possível concluir agora.')
  return payload
}

function Logo() { return <a className="brand" href="https://mytvapp.com.br" aria-label="MyTV"><img src="https://mytvapp.com.br/assets/mytv-logo.png" alt="MyTV" /><span>WATCH</span></a> }

function Login({ onToken }) {
  const [id, setId] = useState(''); const [step, setStep] = useState('id'); const [account, setAccount] = useState(null)
  const [password, setPassword] = useState(''); const [name, setName] = useState(''); const [email, setEmail] = useState(''); const [phone, setPhone] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const identify = async (event) => {
    event.preventDefault(); setError(''); setLoading(true)
    try {
      const data = await accountRequest({ action: 'lookup', account_id: id })
      setAccount(data)
      setStep(data.needs_completion ? 'profile' : 'password')
    }
    catch (reason) { setError(reason.message) }
    finally { setLoading(false) }
  }
  const login = async (event) => {
    event.preventDefault(); setError(''); setLoading(true)
    try { const data = await accountRequest({ action: 'login', account_id: id, password }); onToken(data.token) }
    catch (reason) { setError(reason.message) }
    finally { setLoading(false) }
  }
  const complete = async (event) => {
    event.preventDefault(); setError(''); setLoading(true)
    try {
      const data = await accountRequest({ action: 'complete_profile', account_id: id, name, email, phone, ...(account?.has_password ? { current_password: password } : { password }) })
      onToken(data.token)
    } catch (reason) { setError(reason.message) }
    finally { setLoading(false) }
  }
  const reset = () => { setStep('id'); setPassword(''); setError(''); setAccount(null) }
  return <main className="auth-shell"><section className="auth-copy"><Logo /><p className="eyebrow">MYTV NO NAVEGADOR</p><h1>A sua tela.<br /><em>Onde você estiver.</em></h1><p>Entre com o mesmo ID e senha usados na sua conta MyTV para assistir ao vivo, filmes, séries e esportes.</p><div className="auth-orbs" /></section><section className="login-card"><span className="lock">{icon('lock')}</span><h2>Entrar na MyTV</h2><p>Use o ID mostrado na sua TV.</p><form onSubmit={submit}><label>ID MyTV<input value={id} onChange={(event) => setId(event.target.value.replace(/\D/g, ''))} inputMode="numeric" placeholder="Ex.: 12345678" autoFocus /></label><label>Senha<input value={password} onChange={(event) => setPassword(event.target.value)} type="password" placeholder="Sua senha" /></label>{error && <div className="form-error">{error}</div>}<button className="primary full" disabled={loading}>{loading ? 'Entrando…' : 'Entrar e assistir'} <b>→</b></button></form><div className="auth-links"><a href="https://mytvapp.com.br/minha-conta">Não tenho senha / completar cadastro</a><a href="https://mytvapp.com.br/#planos">Ainda não sou cliente</a></div></section></main>
  return <main className="auth-shell"><section className="auth-copy"><Logo /><p className="eyebrow">MYTV NO NAVEGADOR</p><h1>A sua tela.<br /><em>Onde você estiver.</em></h1><p>Entre com o mesmo ID da sua TV. Nós pediremos somente os dados necessários para concluir seu acesso.</p><div className="auth-orbs" /></section><section className="login-card"><span className="lock">{icon('lock')}</span><h2>{step === 'id' ? 'Qual é o seu ID?' : step === 'password' ? 'Confirme sua senha' : account?.has_password ? 'Complete seu cadastro' : 'Crie sua senha'}</h2><p>{step === 'id' ? 'Ele aparece nas configurações do aplicativo na sua TV.' : `ID MyTV #${id}`}</p>{step === 'id' && <form onSubmit={identify}><label>ID MyTV<input value={id} onChange={(event) => setId(event.target.value.replace(/\D/g, ''))} inputMode="numeric" placeholder="Ex.: 12345678" autoFocus /></label>{error && <div className="form-error">{error}</div>}<button className="primary full" disabled={loading}>{loading ? 'Verificando…' : 'Avançar'} <b>→</b></button></form>}{step === 'password' && <form onSubmit={login}><label>Senha<input value={password} onChange={(event) => setPassword(event.target.value)} type="password" placeholder="Sua senha" autoFocus /></label>{error && <div className="form-error">{error}</div>}<button className="primary full" disabled={loading}>{loading ? 'Entrando…' : 'Entrar e assistir'} <b>→</b></button><button className="back-link" type="button" onClick={reset}>← Usar outro ID</button></form>}{step === 'profile' && <form onSubmit={complete}>{account?.has_password && <label>Senha atual<input value={password} onChange={(event) => setPassword(event.target.value)} type="password" placeholder="Confirme para continuar" autoFocus /></label>}<label>Nome completo<input value={name} onChange={(event) => setName(event.target.value)} placeholder="Como podemos chamar você?" autoFocus={!account?.has_password} /></label><label>E-mail<input value={email} onChange={(event) => setEmail(event.target.value)} type="email" placeholder="voce@email.com" /></label><label>Telefone com DDD<input value={phone} onChange={(event) => setPhone(event.target.value)} inputMode="tel" placeholder="(00) 00000-0000" /></label>{!account?.has_password && <label>Crie uma senha<input value={password} onChange={(event) => setPassword(event.target.value)} type="password" placeholder="Pelo menos 8 caracteres" /></label>}{error && <div className="form-error">{error}</div>}<button className="primary full" disabled={loading}>{loading ? 'Salvando…' : 'Concluir e assistir'} <b>→</b></button><button className="back-link" type="button" onClick={reset}>← Usar outro ID</button></form>}<div className="auth-links"><a href="https://mytvapp.com.br/#planos">Ainda não sou cliente</a></div></section></main>
}

function VideoPlayer({ channel, onClose }) {
  const video = useRef(null); const [message, setMessage] = useState('Preparando transmissão…')
  useEffect(() => {
    const source = channel?.streams?.[0]
    if (!source?.url || !video.current) { setMessage('Este canal não possui uma transmissão disponível agora.'); return }
    const element = video.current
    const headers = source.headers || {}
    let hls
    const onError = () => setMessage('Não foi possível iniciar esta transmissão. Tente outro canal.')
    if (Hls.isSupported()) { hls = new Hls({ xhrSetup: xhr => Object.entries(headers).forEach(([name, value]) => xhr.setRequestHeader(name, value)) }); hls.loadSource(source.url); hls.attachMedia(element); hls.on(Hls.Events.MANIFEST_PARSED, () => { setMessage(''); element.play().catch(() => {}) }); hls.on(Hls.Events.ERROR, (_, data) => { if (data.fatal) onError() }) }
    else if (element.canPlayType('application/vnd.apple.mpegurl')) { element.src = source.url; element.addEventListener('loadedmetadata', () => { setMessage(''); element.play().catch(() => {}) }) }
    else onError()
    return () => { hls?.destroy(); element.pause(); element.removeAttribute('src'); element.load() }
  }, [channel])
  return <div className="player-modal" role="dialog" aria-modal="true"><button className="player-close" onClick={onClose}>× Fechar</button><div className="player-frame"><video ref={video} controls playsInline /><div className={`player-message ${message ? '' : 'hidden'}`}>{message}</div></div><div className="player-meta"><div><span className="live-tag">● AO VIVO</span><h2>{channel.name}</h2><p>{channel.categories?.join(' · ') || 'MyTV'}</p></div><button className="outline" onClick={onClose}>Voltar aos canais</button></div></div>
}

function Watch({ token, account, onLogout }) {
  const [section, setSection] = useState('home'); const [channels, setChannels] = useState([]); const [loading, setLoading] = useState(true); const [error, setError] = useState(''); const [selected, setSelected] = useState(null); const [query, setQuery] = useState('')
  useEffect(() => {
    const controller = new AbortController(); setLoading(true)
    fetch(`${API}/live_tv.php?limit=500`, { headers: { Authorization: `Bearer ${token}` }, signal: controller.signal })
      .then(r => r.ok ? r.json() : r.json().then(data => Promise.reject(new Error(data.message || 'Não foi possível carregar os canais.'))))
      .then(data => setChannels(Array.isArray(data.channels) ? data.channels : []))
      .catch(reason => { if (reason.name !== 'AbortError') setError(reason.message) })
      .finally(() => setLoading(false))
    return () => controller.abort()
  }, [token])
  // Mantém o navegador validando a posse da sessão. Assim, quando a mesma
  // conta entrar em outro dispositivo, esta tela retorna ao login sem deixar
  // uma reprodução anterior ativa indefinidamente.
  useEffect(() => {
    const verify = () => accountRequest({ action: 'me' }, token).catch(() => onLogout())
    const interval = window.setInterval(verify, 45000)
    window.addEventListener('focus', verify)
    return () => { window.clearInterval(interval); window.removeEventListener('focus', verify) }
  }, [token, onLogout])
  const categories = useMemo(() => ['Todos', ...new Set(channels.flatMap(channel => channel.categories || []))], [channels])
  const [category, setCategory] = useState('Todos')
  const displayed = useMemo(() => channels.filter(channel => (category === 'Todos' || (channel.categories || []).includes(category)) && channel.name.toLocaleLowerCase('pt-BR').includes(query.toLocaleLowerCase('pt-BR'))), [channels, category, query])
  const nav = [['home', 'Início'], ['live', 'TV ao vivo'], ['movie', 'Filmes e séries'], ['sport', 'Esportes']]
  const showCatalog = section === 'home' || section === 'live'
  return <main className="watch-shell"><aside className="sidebar"><Logo /><nav>{nav.map(([key, label]) => <button key={key} className={section === key ? 'active' : ''} onClick={() => setSection(key)}><span>{icon(key)}</span><b>{label}</b></button>)}</nav><button className="logout" onClick={onLogout}>{icon('logout')} Sair</button></aside><section className="watch-content"><header className="watch-header"><div><p className="eyebrow">BEM-VINDO, {account.name?.split(' ')[0] || 'CLIENTE'}</p><h1>{section === 'live' ? 'TV ao vivo' : section === 'movie' ? 'Filmes e séries' : section === 'sport' ? 'Esportes' : 'O que você quer assistir?'}</h1></div><div className="user-chip"><span>{(account.name || 'M').slice(0, 1)}</span><div><b>{account.name || `ID ${account.id}`}</b><small>Assinatura ativa</small></div></div></header>{showCatalog && <><div className="hero"><div><span className="live-tag">● AO VIVO AGORA</span><h2>Uma TV completa,<br />do seu jeito.</h2><p>Seus canais organizados para você aproveitar cada momento.</p><button className="primary" onClick={() => setSection('live')}>{icon('play')} Explorar canais</button></div></div><div className="toolbar"><label>{icon('search')}<input value={query} onChange={event => setQuery(event.target.value)} placeholder="Buscar canal" /></label></div><div className="category-strip">{categories.slice(0, 18).map(item => <button key={item} onClick={() => setCategory(item)} className={category === item ? 'active' : ''}>{item}</button>)}</div>{loading && <div className="state">Carregando sua programação…</div>}{error && <div className="state error">{error}</div>}{!loading && !error && <section className="channel-section"><div className="section-label"><h2>{category === 'Todos' ? 'Canais para você' : category}</h2><span>{displayed.length} canais</span></div><div className="channel-grid">{displayed.map(channel => <button className="channel-card" key={channel.id} onClick={() => setSelected(channel)}>{channel.logo ? <img src={channel.logo} alt={channel.name} /> : <strong>{channel.name}</strong>}<div className="channel-hover"><span>{icon('play')}</span><b>Assistir</b></div></button>)}</div></section>}</>}{section === 'movie' && <ComingSoon title="Filmes e séries" text="O catálogo e a continuidade de episódios serão conectados na próxima etapa usando as mesmas fontes protegidas do aplicativo." />}{section === 'sport' && <ComingSoon title="Esportes" text="A agenda ao vivo e suas fontes serão integradas com a mesma programação entregue ao aplicativo." />}</section>{selected && <VideoPlayer channel={selected} onClose={() => setSelected(null)} />}</main>
}

function ComingSoon({ title, text }) { return <section className="coming"><span>✦</span><h2>{title}</h2><p>{text}</p><a className="primary" href="https://mytvapp.com.br/#planos">Ver minha assinatura</a></section> }

function App() {
  const [token, setToken] = useState(() => sessionStorage.getItem(sessionKey) || ''); const [account, setAccount] = useState(null); const [state, setState] = useState(token ? 'checking' : 'login')
  useEffect(() => { if (!token) return; accountRequest({ action: 'me' }, token).then(data => { setAccount(data.account); setState(data.account.can_watch ? 'watch' : 'renew') }).catch(() => { sessionStorage.removeItem(sessionKey); setToken(''); setState('login') }) }, [token])
  const onToken = newToken => { sessionStorage.setItem(sessionKey, newToken); setToken(newToken); setState('checking') }
  if (state === 'checking') return <div className="loading-screen"><Logo /><span>Preparando sua MyTV…</span></div>
  if (state === 'renew') return <main className="renew"><Logo /><span className="lock">⌁</span><h1>Sua assinatura precisa<br />ser renovada.</h1><p>Renove seu plano para voltar a assistir no navegador, na TV e em todos os seus dispositivos.</p><a className="primary" href="https://mytvapp.com.br/minha-conta">Renovar assinatura →</a><button onClick={() => { sessionStorage.removeItem(sessionKey); setToken(''); setState('login') }}>Entrar com outra conta</button></main>
  return token && account ? <Watch token={token} account={account} onLogout={() => { sessionStorage.removeItem(sessionKey); setToken(''); setAccount(null); setState('login') }} /> : <Login onToken={onToken} />
}

createRoot(document.getElementById('root')).render(<App />)
