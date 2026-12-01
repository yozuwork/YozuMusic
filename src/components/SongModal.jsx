import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { FiCheck, FiChevronDown, FiClipboard, FiEdit3, FiExternalLink, FiImage, FiLink, FiPlus, FiX } from 'react-icons/fi'
import { MOOD_TAGS, SONG_CATEGORIES } from '../data/initialSongs.js'
import { getAutoCover, getBilibiliVideoKey, getLinkMetadata, getPlatform, isWebUrl, parseMusicShareText } from '../utils/songLinks.js'
import { compressCoverImage } from '../utils/compressCoverImage.js'
import WorkPickerModal from './WorkPickerModal.jsx'

const emptyForm = {
  url: '',
  title: '',
  artist: '',
  coverUrl: '',
  categories: [],
  tags: [],
  note: '',
  workId: '',
  workTitle: '',
}

function ToggleGroup({ label, options, values, onChange, required }) {
  function toggle(value) {
    onChange(values.includes(value) ? values.filter((item) => item !== value) : [...values, value])
  }

  return (
    <fieldset className="toggle-fieldset">
      <legend>{label} {required && <span>*</span>}</legend>
      <div>
        {options.map((option) => {
          const value = typeof option === 'string' ? option : option.id
          const text = typeof option === 'string' ? option : option.label
          return (
          <button
            type="button"
            key={value}
            className={values.includes(value) ? 'choice-chip selected' : 'choice-chip'}
            onClick={() => toggle(value)}
          >
            {values.includes(value) && <FiCheck aria-hidden="true" />}
            {text}
          </button>
          )
        })}
      </div>
    </fieldset>
  )
}

export default function SongModal({ open, song, works = [], moodTags = MOOD_TAGS, defaults, onClose, onSave, onCreateWork }) {
  const [form, setForm] = useState(emptyForm)
  const savingRef = useRef(false)
  const [isSaving, setIsSaving] = useState(false)
  const [error, setError] = useState('')
  const [metadataStatus, setMetadataStatus] = useState('idle')
  const [isProcessingCover, setIsProcessingCover] = useState(false)
  const [isCoverFocused, setIsCoverFocused] = useState(false)
  const [isWorkPickerOpen, setIsWorkPickerOpen] = useState(false)
  const fileInputRef = useRef(null)

  const applyCoverFile = useCallback(async (file) => {
    setIsProcessingCover(true)
    try {
      const coverUrl = await compressCoverImage(file)
      setForm((current) => ({ ...current, coverUrl }))
    } catch (coverError) {
      setError(coverError.message || '圖片處理失敗，請換一張圖片試試。')
    } finally {
      setIsProcessingCover(false)
    }
  }, [])

  useEffect(() => {
    if (!open) return
    setForm(song ? {
      url: song.url,
      title: song.title,
      artist: song.artist,
      coverUrl: song.coverUrl,
      categories: Array.isArray(song.categories) ? song.categories : [],
      tags: Array.isArray(song.tags) ? song.tags : [],
      note: song.note || '',
      workId: song.workId || '',
      workTitle: song.workTitle || works.find((work) => work.id === song.workId)?.title || '',
    } : {
      ...emptyForm,
      categories: defaults?.categories || [],
      tags: defaults?.tags || [],
    })
    setError('')
    setMetadataStatus('idle')
    setIsWorkPickerOpen(false)
  }, [open, song])

  useEffect(() => {
    const url = form.url.trim()
    const platform = getPlatform(url)
    const supportsMetadata = platform === 'YouTube' || (platform === 'Bilibili' && getBilibiliVideoKey(url))
    if (!open || song || !supportsMetadata || !isWebUrl(url)) {
      setMetadataStatus((current) => current === 'shared' ? current : 'idle')
      return undefined
    }

    const controller = new AbortController()
    const timer = window.setTimeout(async () => {
      setMetadataStatus('loading')
      try {
        const metadata = await getLinkMetadata(url, controller.signal)
        setForm((current) => {
          if (current.url.trim() !== url) return current
          return {
            ...current,
            title: current.title.trim() ? current.title : metadata.title,
            artist: current.artist.trim() ? current.artist : metadata.artist,
            coverUrl: current.coverUrl.trim() ? current.coverUrl : metadata.coverUrl,
          }
        })
        setMetadataStatus('success')
      } catch (metadataError) {
        if (metadataError.name !== 'AbortError') {
          console.warn('[YozuMusic][Metadata] 無法取得連結資料', metadataError)
          setMetadataStatus('error')
        }
      }
    }, 450)

    return () => {
      window.clearTimeout(timer)
      controller.abort()
    }
  }, [form.url, open, song])

  useEffect(() => {
    if (!open) return undefined
    const handleKeyDown = (event) => {
      if (event.key !== 'Escape' || isWorkPickerOpen) return
      if (!savingRef.current) onClose()
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [open, onClose, isWorkPickerOpen])

  useEffect(() => {
    if (!open) return undefined

    function handlePaste(event) {
      const targetTag = event.target?.tagName
      if (['INPUT', 'TEXTAREA', 'SELECT'].includes(targetTag)) return

      const items = event.clipboardData?.items
      if (items) {
        for (const item of items) {
          if (!item.type?.startsWith('image/')) continue

          const file = item.getAsFile()
          if (!file) continue

          event.preventDefault()
          applyCoverFile(file)
          return
        }
      }

      const pastedText = event.clipboardData?.getData('text')?.trim() ?? ''
      if (/^https?:\/\//i.test(pastedText)) {
        event.preventDefault()
        setForm((current) => ({ ...current, coverUrl: pastedText }))
      }
    }

    window.addEventListener('paste', handlePaste)
    return () => window.removeEventListener('paste', handlePaste)
  }, [applyCoverFile, open])

  const previewCover = useMemo(() => form.coverUrl || getAutoCover(form.url), [form.coverUrl, form.url])

  function updateField(event) {
    const { name, value } = event.target
    if (name === 'url') setMetadataStatus('idle')
    setForm((current) => ({ ...current, [name]: value }))
  }

  function applySharedText(value) {
    const shared = parseMusicShareText(value)
    if (!shared.url) return false

    setForm((current) => ({
      ...current,
      url: shared.url,
      title: shared.title || current.title,
    }))
    setMetadataStatus(shared.title ? 'shared' : 'idle')
    setError('')
    return true
  }

  function handleLinkPaste(event) {
    const value = event.clipboardData?.getData('text') ?? ''
    if (!applySharedText(value)) return
    event.preventDefault()
  }

  async function handleFileChange(event) {
    const file = event.target.files?.[0]
    if (!file) return
    event.target.value = ''
    await applyCoverFile(file)
  }

  async function pasteLink() {
    try {
      const value = (await navigator.clipboard.readText()).trim()
      if (value && !applySharedText(value)) {
        setError('剪貼簿中找不到有效的 http 或 https 音樂連結。')
      }
    } catch {
      setError('無法讀取剪貼簿，請直接在欄位貼上連結。')
    }
  }

  async function submit(event) {
    event.preventDefault()
    if (savingRef.current || isProcessingCover) return
    if (!isWebUrl(form.url.trim())) {
      setError('請輸入有效的 http 或 https 音樂連結。')
      return
    }
    if (!form.title.trim()) {
      setError('請替這首歌填寫名稱。')
      return
    }
    if (!form.categories.length) {
      setError('至少選擇一個主分類；同一首歌可以選很多個。')
      return
    }

    savingRef.current = true
    setIsSaving(true)
    setError('')
    try {
    await onSave({
      ...form,
      url: form.url.trim(),
      title: form.title.trim(),
      artist: form.artist.trim(),
      coverUrl: form.coverUrl.trim() || getAutoCover(form.url),
      note: form.note.trim(),
      workId: form.workId,
      workTitle: form.workTitle.trim(),
      platform: getPlatform(form.url),
      favorite: song?.favorite ?? false,
    })
    } catch (saveError) {
      setError(saveError.message || '儲存失敗，請稍後再試。')
    } finally {
      savingRef.current = false
      setIsSaving(false)
    }
  }

  if (!open) return null

  return (
    <>
    <div className="modal-backdrop" role="presentation" onMouseDown={(event) => event.target === event.currentTarget && !isSaving && onClose()}>
      <section className="song-modal" role="dialog" aria-modal="true" aria-labelledby="song-modal-title">
        <button className="modal-close" type="button" aria-label="關閉" disabled={isSaving} onClick={onClose}><FiX /></button>
        <div
          className="modal-preview"
          tabIndex="0"
          onFocus={() => setIsCoverFocused(true)}
          onBlur={() => setIsCoverFocused(false)}
        >
          {previewCover && <img className="modal-preview-cover" src={previewCover} alt="" referrerPolicy="no-referrer" />}
          <span>{song ? <FiEdit3 /> : <FiPlus />} MUSIC CLIPPING</span>
          <h2 id="song-modal-title">{song ? '編輯這張聲音卡片' : '貼上一段喜歡的聲音'}</h2>
          <p>一筆收藏可放進多個分區，不需要重複新增。</p>
          <button
            className="cover-upload-btn"
            type="button"
            disabled={isProcessingCover}
            onPointerDown={(event) => event.stopPropagation()}
            onClick={() => fileInputRef.current?.click()}
          >
            <FiImage aria-hidden="true" />
            {isProcessingCover ? '處理圖片中…' : form.coverUrl ? '更換封面' : '上傳封面'}
          </button>
          <input ref={fileInputRef} type="file" accept="image/*" hidden onChange={handleFileChange} />
          {!form.coverUrl && (
            <span className="cover-paste-hint">
              <FiClipboard aria-hidden="true" />
              {isCoverFocused ? '已就緒，貼上圖片或圖片網址吧！' : '也可直接貼上圖片或圖片網址（Ctrl/Cmd+V）'}
            </span>
          )}
        </div>

        <form className="song-form" onSubmit={submit} aria-busy={isSaving}>
          <fieldset className="song-form-fields" disabled={isSaving}>
          <div className="form-field full-width">
            <label htmlFor="song-url">音樂連結 <span>*</span></label>
            <div className="url-input-wrap">
              <FiLink aria-hidden="true" />
              <input id="song-url" name="url" type="url" value={form.url} placeholder="貼上 YouTube、Spotify、Bilibili 或其他音樂連結…" onChange={updateField} onPaste={handleLinkPaste} autoFocus />
              <button type="button" onClick={pasteLink}><FiClipboard /> 貼上</button>
            </div>
            <div className="link-meta-row">
              {form.url && (
                <small>
                  辨識為 {getPlatform(form.url)}
                  {getAutoCover(form.url) ? '・已自動抓取 YouTube 封面' : ''}
                  {metadataStatus === 'shared' && '・已從分享文字填入歌曲名稱'}
                  {metadataStatus === 'loading' && '・正在讀取標題…'}
                  {metadataStatus === 'success' && (getPlatform(form.url) === 'Bilibili' ? '・已自動填入封面、標題與來源' : '・已自動填入標題與來源')}
                  {metadataStatus === 'error' && '・無法取得標題，請手動輸入'}
                </small>
              )}
              <a className="bilibili-cover-link" href="https://bilibilia.com/" target="_blank" rel="noopener noreferrer">
                抓取B站封面 <FiExternalLink aria-hidden="true" />
              </a>
            </div>
          </div>

          <div className="form-field">
            <label htmlFor="song-title">歌曲名稱 <span>*</span></label>
            <input id="song-title" name="title" value={form.title} placeholder="例如：Blue Bird" onChange={updateField} />
          </div>
          <div className="form-field">
            <label htmlFor="song-artist">歌手／來源</label>
            <input id="song-artist" name="artist" value={form.artist} placeholder="例如：生物股長" onChange={updateField} />
          </div>
          <div className="form-field full-width">
            <label htmlFor="song-work-trigger">關聯作品</label>
            <button
              id="song-work-trigger"
              type="button"
              className="work-picker-trigger"
              onClick={() => setIsWorkPickerOpen(true)}
            >
              <span>{form.workTitle || '選擇作品'}</span>
              <FiChevronDown aria-hidden="true" />
            </button>
            <small>找不到作品時，可以在選擇視窗裡直接新增。</small>
          </div>
          <div className="form-field full-width">
            <label htmlFor="song-cover">自訂封面網址</label>
            <input id="song-cover" name="coverUrl" type="url" value={form.coverUrl} placeholder="選填；也可用上方按鈕上傳或直接貼上圖片" onChange={updateField} />
          </div>

          <ToggleGroup label="主分類" required options={SONG_CATEGORIES} values={form.categories} onChange={(categories) => setForm((current) => ({ ...current, categories }))} />
          <ToggleGroup label="歌曲感覺" options={moodTags} values={form.tags} onChange={(tags) => setForm((current) => ({ ...current, tags }))} />

          <div className="form-field full-width">
            <label htmlFor="song-note">歌曲描述</label>
            <textarea id="song-note" name="note" rows="4" value={form.note} placeholder="例如：溫暖又帶點懷念的鋼琴旋律，像傍晚散步時的微風，適合放鬆、閱讀。" onChange={updateField} />
            <small>記下氛圍、情緒或適合聆聽的情境，描述會顯示在歌曲卡片上。</small>
          </div>

          {error && <p className="form-error" role="alert">{error}</p>}
          {isSaving && <p role="status">正在儲存歌曲，請稍候…</p>}
          <div className="modal-actions">
            <button className="cancel-button" type="button" disabled={isSaving} onClick={onClose}>取消</button>
            <button className="save-button" type="submit" disabled={isSaving || isProcessingCover}>{isSaving ? '儲存中…' : song ? '儲存變更' : '收藏這首歌'} <FiCheck /></button>
          </div>
          </fieldset>
        </form>
      </section>
    </div>
    <WorkPickerModal
      open={isWorkPickerOpen}
      works={works}
      selectedWorkId={form.workId}
      onClose={() => setIsWorkPickerOpen(false)}
      onApply={(workId, workTitle) => setForm((current) => ({ ...current, workId, workTitle }))}
      onCreateWork={onCreateWork}
    />
    </>
  )
}
