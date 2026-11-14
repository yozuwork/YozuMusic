import { FiArrowUpRight, FiHeadphones, FiMusic, FiPlus } from 'react-icons/fi'

export default function MoodHome({ tags, songs, remoteFirestore, onOpen, onBrowse }) {
  return <section className="mood-home">
    <header className="mood-intro">
      <span className="mood-eyebrow"><FiHeadphones /> YOUR MOOD, YOUR MUSIC</span>
      <h1>今天，想聽什麼心情？</h1>
      <p>選一個主題，讓音樂陪你進入當下的節奏。</p>
      <button type="button" onClick={onBrowse}>探索全部收藏 <FiArrowUpRight /></button>
    </header>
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
