import { useEffect, useMemo, useState } from 'react'
import { BrandLogo, Heart, Icon, MobileNav } from './workspace.jsx'

const API = (import.meta.env.VITE_MYT_API_BASE || 'https://acodes.pro/mytv_backend/api').replace(/\/$/, '')
const platformLogos = [
  ['Netflix', 'https://static.vecteezy.com/ti/vetor-gratis/p1/20190493-netflix-logotipo-netflix-icone-livre-gratis-vetor.jpg'], ['Prime Video', 'https://rollingstone.com.br/wp-content/uploads/logo_prime_video_foto_reproducao.jpg'], ['HBO Max', 'https://i.pinimg.com/736x/c7/d6/b0/c7d6b09c6a4f721c831f157b3ebe9ed9.jpg'], ['Disney+', 'https://disneyplusbrasil.com.br/wp-content/uploads/2024/03/Disney-Plus-novo-logotipo.jpg'], ['Apple TV+', 'https://1000logos.net/wp-content/uploads/2022/02/Apple-TV-Logo.jpg'], ['Globoplay', 'https://t2.tudocdn.net/602261?w=1200&h=1200']
]
const platformByName = {Netflix:{id:'netflix',provider:'Netflix',color:'#e50914',intro:'/video/netflix.mp4'},'Prime Video':{id:'prime',provider:'Prime Video',color:'#00a8e1',intro:'/video/primevideo.mp4'},'HBO Max':{id:'max',provider:'HBO Max',color:'#6c2bd9',intro:'/video/hbomax.mp4'},'Disney+':{id:'disney',provider:'Disney+',color:'#0b63ce',intro:'/video/disneyplus.mp4'},'Apple TV+':{id:'apple',provider:'Apple TV+',color:'#55555a',intro:'/video/appletv.mp4'},Globoplay:{id:'globoplay',provider:'Globoplay',color:'#ff5b23',intro:''}}
const icon = value => ({ search: '⌕', home: '⌂', favorite: '♡', sport: '◌', live: '▣', movie: '▷', series: '≡', settings: '⚙', logout: '↗', play: '▶' }[value] || '•')
const expiryDate = value => { const normalized = String(value || '').trim().replace(' ', 'T'); const date = normalized ? new Date(normalized) : null; return date && !Number.isNaN(date.getTime()) ? date : null }
const daysUntil = account => { const date = expiryDate(account?.expires_at); return date ? Math.ceil((date.getTime() - Date.now()) / 86400000) : null }

function ChannelCard({ channel, onPlay, isFavorite, onFavorite }) {
  const [epg, setEpg] = useState(null); const [loaded, setLoaded] = useState(false)
  const loadEpg = () => { if (loaded) return; setLoaded(true); fetch(`${API}/get_epg.php?channel_id=${encodeURIComponent(channel.id)}`).then(response => response.ok ? response.json() : null).then(setEpg).catch(() => {}) }
  const now = epg?.now?.title || 'Programação não identificada'; const next = epg?.next?.[0]?.title
  return <article className="tizen-channel" onMouseEnter={loadEpg} onFocus={loadEpg}><button className="channel-play" onClick={() => onPlay(channel)}><span className="channel-logo">{channel.logo ? <img src={channel.logo} alt={channel.name} /> : <b>{channel.name}</b>}</span><span className="channel-details"><i>● AO VIVO</i><strong>{channel.name}</strong><small>{now}</small>{next && <small>Depois: {next}</small>}<em>Assistir</em></span></button><button className={isFavorite ? 'channel-favorite active' : 'channel-favorite'} aria-label="Favoritar canal" onClick={() => onFavorite(channel)}><Heart filled={isFavorite} /></button></article>
}

function AvailabilityInbox({ token }) {
  const [open, setOpen] = useState(false)
  const [alerts, setAlerts] = useState([])
  const [loading, setLoading] = useState(false)

  const refreshAlerts = () => {
    if (!token) return
    setLoading(true)
    fetch(`${API}/watch_availability_alerts.php`, {
      headers: { Authorization: `Bearer ${token}` },
      cache: 'no-store'
    })
      .then(response => response.ok ? response.json() : null)
      .then(data => setAlerts(Array.isArray(data?.alerts) ? data.alerts : []))
      .catch(() => setAlerts([]))
      .finally(() => setLoading(false))
  }

  useEffect(() => { refreshAlerts() }, [token])
  const unread = alerts.filter(alert => !alert.read_at).length

  return <div className="availability-inbox">
    <button type="button" className="availability-inbox-trigger" aria-label="Notificações" title="Notificações" onClick={() => { setOpen(value => !value); if (!open) refreshAlerts() }}>
      <span aria-hidden="true">✉</span>
      {unread > 0 && <b>{unread > 99 ? '99+' : unread}</b>}
    </button>
    {open && <section className="availability-inbox-menu" aria-label="Suas notificações">
      <strong>Notificações</strong>
      {loading && <small>Atualizando…</small>}
      {!loading && alerts.length === 0 && <p>Nenhuma notificação nova.</p>}
      {alerts.map(alert => <button type="button" className={alert.read_at ? 'availability-inbox-item read' : 'availability-inbox-item'} key={alert.id}>
        {alert.poster_url ? <img src={alert.poster_url} alt="" /> : <span className="availability-inbox-poster">▶</span>}
        <span><b>{alert.title}</b>{alert.season_number && <small>T{alert.season_number} · E{alert.episode_number}</small>}<em>Já está disponível para assistir.</em></span>
      </button>)}
    </section>}
  </div>
}

export default function TizenHome({ account, home, channels, sports = [], categories, activeCategory, heroIndex, setHeroIndex, setSection, setCategory, setSelected, favorites, toggleFavorite, logout, onOpenPlatform, token }) {
  const [active, setActive] = useState('home')
  const days = daysUntil(account)
  const heroes = home?.settings?.hero_enabled === false ? [] : (home?.heroes?.length ? home.heroes : [{ title: 'Tudo o que você gosta.', description: 'TV ao vivo, filmes, séries e esportes em uma só tela.', badge_text: 'MYTV', backdrop_url: '' }])
  const hero = heroes[Math.min(heroIndex, heroes.length - 1)]
  const featured = useMemo(() => channels.filter(channel => activeCategory === 'Todos' || (channel.categories || []).includes(activeCategory)), [channels, activeCategory]); const sportsHero = hero?.destination?.toUpperCase().includes('SPORT') ? (sports.find(item => item.isLive) || sports[0]) : null; const footballBackdrop = home?.settings?.sports_backdrop_url || 'https://acodes.pro/mytv_backend/assets/footballwallpaper.png'; const heroBackdrop = sportsHero ? footballBackdrop : (hero?.backdrop_url || '')
  const go = key => { setActive(key); if (key === 'live') { setCategory('Todos'); setSection('live') } else if (key === 'sport' || key === 'search') setSection(key); else if (key === 'movie' || key === 'series') setSection(key); else if (key === 'favorite' || key === 'settings') setSection(key); else setSection('home') }
  useEffect(()=>{const target=document.querySelector('.tizen-platforms');const open=event=>{const name=event.target.closest('button')?.querySelector('img')?.alt;const data=platformByName[name];const logo=event.target.closest('button')?.querySelector('img')?.src;if(data&&onOpenPlatform)onOpenPlatform({...data,name,logo})};target?.addEventListener('click',open);return()=>target?.removeEventListener('click',open)},[onOpenPlatform])
  const goLive = category => { setActive('live'); setCategory(category); setSection('live') }
  const nav = [['search', 'Buscar'], ['home', 'Início'], ['favorite', 'Favoritos'], ['sport', 'Esportes'], ['live', 'TV ao vivo'], ['movie', 'Filmes'], ['series', 'Séries'], ['settings', 'Configurações']]
  const featureCards = home?.feature_cards?.length ? home.feature_cards : [{ id: 'sports', title: 'Esportes ao vivo', subtitle: 'Partidas e campeonatos', destination: 'SPORTS', background_color: '#4d2b23' }, { id: 'kids', title: 'Conteúdo infantil', subtitle: 'Para toda a família', destination: 'LIVE', background_color: '#153d62' }, { id: 'live', title: 'TV ao vivo', subtitle: 'Canais e programação', destination: 'LIVE', background_color: '#19494d' }]
  const expiration = expiryDate(account?.expires_at)
  return <main className="tizen-shell"><div className="tizen-backdrop" style={heroBackdrop ? { backgroundImage: `url(${heroBackdrop})` } : undefined} /><div className="tizen-shade" /><aside className="tizen-sidebar"><a className="tizen-brand" href="https://mytvapp.com.br"><BrandLogo /></a>{nav.map(([key, label]) => <button key={key} className={active === key ? 'active' : ''} onClick={() => go(key)}><Icon name={key} /><b>{label}</b></button>)}<button className="tizen-exit" onClick={logout}><Icon name="logout" /><b>Sair</b></button></aside><MobileNav section={active} setSection={go} /><section className="tizen-content"><header className="tizen-top"><AvailabilityInbox token={token} /><span>Olá, {account.name?.split(' ')[0] || 'cliente'}</span><small>Sua conta está ativa</small>{expiration && <b className={days !== null && days <= 5 ? 'expiry-tag soon' : 'expiry-tag'}>{days !== null && days >= 0 && days <= 5 ? `Vence em ${days} dia${days === 1 ? '' : 's'}` : `Vencimento: ${expiration.toLocaleDateString('pt-BR')}`}</b>}</header><section className={sportsHero ? 'tizen-hero sports-home-hero' : 'tizen-hero'}><div><p>{sportsHero ? (sportsHero.leagueName || hero.badge_text || 'ESPORTES') : (hero.badge_text || 'MYTV')}</p><h1>{sportsHero ? `${sportsHero.homeTeam} × ${sportsHero.awayTeam}` : hero.title}</h1><div className="tizen-meta">{sportsHero?.isLive ? <b className="hero-live-tag">● AO VIVO</b> : (hero.rating_text || 'LIVRE')} {hero.is_live && <b className="hero-live-tag">● AO VIVO</b>}</div><span>{sportsHero ? `${sportsHero.leagueName || 'Esportes ao vivo'} · ${sportsHero.timeStr || 'Assista na MyTV'}` : hero.description}</span><button onClick={() => sportsHero || hero.destination?.toUpperCase().includes('SPORT') ? go('sport') : goLive('Todos')}>{icon('play')} ASSISTIR</button></div>{sportsHero && <aside className="hero-teams"><figure>{sportsHero.homeBadgeUrl && <img src={sportsHero.homeBadgeUrl} alt="" />}<b>{sportsHero.homeTeam}</b></figure><i>×</i><figure>{sportsHero.awayBadgeUrl && <img src={sportsHero.awayBadgeUrl} alt="" />}<b>{sportsHero.awayTeam}</b></figure></aside>}{heroes.length > 1 && <div className="tizen-dots">{heroes.map((_, index) => <i key={index} className={index === heroIndex ? 'active' : ''} onClick={() => setHeroIndex(index)} />)}</div>}</section><section className="tizen-row"><h2>Plataformas de streaming</h2><div className="tizen-platforms">{platformLogos.map(([name, logo]) => <button key={name} onClick={() => go('movie')}><img src={logo} alt={name} onError={event => { event.currentTarget.style.display = 'none'; event.currentTarget.nextElementSibling.style.display = 'block' }} /><span>{name}</span></button>)}</div></section><section className="tizen-row"><h2>{home?.settings?.features_title || 'Explore a MyTV'}</h2><div className="tizen-features">{featureCards.map(card => <button key={card.id} className="api-feature" style={{ backgroundColor: card.background_color || '#172337', backgroundImage: card.image_url ? `linear-gradient(0deg, rgba(4,7,17,.85), rgba(4,7,17,.18)), url(${card.image_url})` : undefined }} onClick={() => card.destination?.toUpperCase().includes('SPORT') ? go('sport') : goLive(card.tag === 'Infantil' ? 'Infantil' : 'Todos')}><b>{card.title}</b><small>{card.subtitle}</small></button>)}</div></section><section className="tizen-row channels-home"><div className="tizen-section-title"><h2>Canais para você</h2><button onClick={() => goLive(activeCategory)}>Ver todos ({featured.length}) →</button></div><div className="tizen-categories">{categories.map(category => <button key={category} className={category === activeCategory ? 'active' : ''} onClick={() => setCategory(category)}>{category}</button>)}</div><div className="tizen-channel-row">{featured.map(channel => <ChannelCard key={channel.id} channel={channel} onPlay={setSelected} isFavorite={favorites.some(item => String(item.id) === String(channel.id))} onFavorite={toggleFavorite} />)}</div></section></section></main>
}
