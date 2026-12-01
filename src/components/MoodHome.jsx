import { useEffect, useMemo, useRef, useState } from 'react'
import { FiArrowUpRight, FiChevronLeft, FiChevronRight, FiMusic, FiPlay, FiPlus } from 'react-icons/fi'
import { fetchSongsPage } from '../lib/firestore/songsApi.js'

export default function MoodHome({ tags, songs, remoteFirestore, onOpen, onBrowse, onPlay, songRevision }) {
  const touchStart = useRef(null)
  const [slideIndex, setSlideIndex] = useState(0)
  const [remoteSongs, setRemoteSongs] = useState([])
  const [loading, setLoading] = useState(remoteFirestore)
  const [error, setError] = useState(false)
  const [retry, setRetry] = useState(0)
  useEffect(() => {
    if (!remoteFirestore) return undefined
    let cancelled = false
    setLoading(true)
    setError(false)
    fetchSongsPage({ sort: 'newest', pageSize: 12 }).then(({ items }) => {
      if (!cancelled) setRemoteSongs(items)
    }).catch(() => {
      if (!cancelled) setError(true)
    }).finally(() => {
      if (!cancelled) setLoading(false)
    })
    return () => { cancelled = true }
  }, [remoteFirestore, songRevision, retry])
  const recentSongs = useMemo(() => {
    const timestamp = (value) => value?.toMillis?.() ?? (Date.parse(value) || 0)
    return [...(remoteFirestore ? remoteSongs : songs)]
      .sort((a, b) => timestamp(b.createdAt) - timestamp(a.createdAt)).slice(0, 12)
  }, [remoteFirestore, remoteSongs, songs])
  const activeIndex = Math.min(slideIndex, Math.max(0, recentSongs.length - 1))
  const activeSong = recentSongs[activeIndex]
  function slide(direction) {
    if (recentSongs.length) setSlideIndex((activeIndex + direction + recentSongs.length) % recentSongs.length)
  }
  return <section className="mood-home">
    <header className="recent-header">
      <div><span className="mood-eyebrow">NEW IN YOUR LIBRARY</span><h1>最近貼的音樂</h1><p>剛收藏的旋律，從這裡接著聽。</p></div>
      <button type="button" className="recent-browse" onClick={onBrowse}>全部收藏 <FiArrowUpRight /></button>
    </header>
    <section className="recent-section" aria-label="最近貼的音樂" aria-roledescription="輪播">
      <div className="recent-toolbar"><span>依新增時間・最新在前</span><div><button type="button" onClick={() => slide(-1)} aria-label="上一首" disabled={loading || error || recentSongs.length < 2}><FiChevronLeft /></button><button type="button" onClick={() => slide(1)} aria-label="下一首" disabled={loading || error || recentSongs.length < 2}><FiChevronRight /></button></div></div>
      {remoteFirestore && loading ? <p role="status">正在載入最近的音樂…</p> : error ? <p role="alert">無法載入音樂。<button type="button" onClick={() => setRetry(value => value + 1)}>重試</button></p> : activeSong ? <>
        <div className="recent-rail" onTouchStart={event => { touchStart.current = event.touches[0] ? { x: event.touches[0].clientX, y: event.touches[0].clientY } : null }} onTouchCancel={() => { touchStart.current = null }} onTouchEnd={event => {
          const start = touchStart.current
          const end = event.changedTouches[0]
          touchStart.current = null
          if (start && end && Math.abs(end.clientX - start.x) > 50 && Math.abs(end.clientX - start.x) > Math.abs(end.clientY - start.y)) slide(end.clientX < start.x ? 1 : -1)
        }} onKeyDown={event => {
          if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
            event.preventDefault()
            slide(event.key === 'ArrowLeft' ? -1 : 1)
          }
        }}>
          <button className="recent-song" type="button" onClick={() => onPlay(activeSong)} aria-label={`播放 ${activeSong.title}`}>
            <span className="recent-cover">{activeSong.coverUrl ? <img src={activeSong.coverUrl} alt="" referrerPolicy="no-referrer" /> : <FiMusic className="recent-placeholder" />}<span className="recent-play"><FiPlay /></span>{activeSong.platform && <span className="recent-platform">{activeSong.platform}</span>}</span>
            <strong>{activeSong.title}</strong><span className="recent-artist">{activeSong.artist || '未知創作者'}</span>
            {activeSong.note?.trim() && <span className="recent-description">{activeSong.note}</span>}
          </button>
        </div>
        <div className="recent-pagination"><span role="status" aria-live="polite">{activeIndex + 1} / {recentSongs.length}</span><div>{recentSongs.map((song, index) => <button key={song.id} type="button" aria-label={`顯示第 ${index + 1} 首：${song.title}`} aria-current={activeIndex === index ? 'true' : undefined} onClick={() => setSlideIndex(index)} />)}</div></div>
      </> : <p className="recent-empty">還沒有貼上音樂，新增第一首收藏吧。</p>}
    </section>
    <div className="mood-section-title"><h2>從一個主題開始</h2><span>{tags.length} 個主題・隨心選歌</span></div>
    <div className="mood-grid">
      {tags.map((tag, index) => {
        const matches = remoteFirestore ? [] : songs.filter((song) => song.tags.includes(tag.id))
        const cover = matches.find((song) => song.coverUrl)?.coverUrl
        return <article className="mood-card" key={tag.id} style={{ '--mood-color': ['#d8e9a7', '#f5c4ab', '#c8d9ef', '#e4c8e7', '#f0de9e', '#bdded4'][index % 6] }}>
          <button type="button" className="mood-art" onClick={() => onOpen(tag)} aria-label={`探索${tag.label}主題`}>
            {cover && <img src={cover} alt="" loading="lazy" referrerPolicy="no-referrer" />}
            <span className="mood-art-number">MOOD / {String(index + 1).padStart(2, '0')}</span>
            <FiMusic className="mood-art-icon" /><strong>#{tag.label}</strong>
            <span className="mood-art-arrow"><FiArrowUpRight /></span>
          </button>
          <div className="mood-card-body">
            <h3>{tag.label}</h3>
            <p>{remoteFirestore ? '打開主題，探索你的音樂收藏。' : matches.length ? `${matches.length} 首收藏，陪伴此刻的你。` : '留一個位置，給符合這個心情的歌。'}</p>
            <div className="mood-card-actions"><button type="button" onClick={() => onOpen(tag)}>選歌聆聽 <FiArrowUpRight /></button><button type="button" onClick={() => onOpen(tag, true)} aria-label={`在${tag.label}主題新增歌曲`}><FiPlus /> 新增歌曲</button></div>
          </div>
        </article>
      })}
    </div>
    {!tags.length && <div className="empty-state"><FiMusic /><h2>還沒有主題標籤</h2><button type="button" onClick={onBrowse}>前往收藏建立標籤</button></div>}
  </section>
}
