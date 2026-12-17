'use client'

import { Fragment, useEffect, useRef, useState, useId } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { readJson } from '@/lib/read-json.mjs'
import { EMPTY_FORM, formWithScan } from '@/lib/add-form.mjs'
import { EDITIONS, PRINTINGS } from '@/lib/edition.mjs'
import CopyrightPageScanner from '@/app/components/CopyrightPageScanner'

// Filled from the copyright page; shown folded under the main fields.
const MORE_FIELDS = [
  ['dimensions', 'Dimensions'],
  ['country_of_origin', 'Country'],
  ['original_language', 'Original Language'],
  ['editor', 'Editor'],
  ['text_by', 'Text'],
  ['translators', 'Translators'],
  ['photographer', 'Photographer'],
  ['cover_photographer', 'Cover Photo'],
  ['food_stylist', 'Food Stylist'],
  ['designer', 'Designer'],
  ['cover_designer', 'Cover Design'],
  ['art_director', 'Art Director'],
  ['illustrator', 'Illustrator'],
]

export default function AddBookFlow() {
  const uid = useId() // ties each label to its form control (htmlFor / id)
  const router = useRouter()
  const [stage, setStage] = useState('idle') // idle | scanning | looking_up | ocr_processing | confirm | saving | done
  const [form, setForm] = useState(EMPTY_FORM)
  const [captureMethod, setCaptureMethod] = useState('manual')
  const [error, setError] = useState(null)
  const [ocrWarning, setOcrWarning] = useState(null)
  const [newBookId, setNewBookId] = useState(null)
  const [coverFile, setCoverFile] = useState(null)
  const [coverPreviewUrl, setCoverPreviewUrl] = useState(null)
  const [uploadingCover, setUploadingCover] = useState(false)
  const videoRef = useRef(null)
  const scannerRef = useRef(null)
  const fileInputRef = useRef(null)

  // Start barcode scanner
  useEffect(() => {
    if (stage !== 'scanning') return
    let active = true

    async function startScanner() {
      const { BrowserMultiFormatReader } = await import('@zxing/browser')
      const reader = new BrowserMultiFormatReader()
      scannerRef.current = reader

      try {
        const devices = await BrowserMultiFormatReader.listVideoInputDevices()
        const backCamera = devices.find(d =>
          /back|rear|environment/i.test(d.label)
        ) ?? devices[0]

        if (!backCamera) {
          setError('No camera found.')
          setStage('idle')
          return
        }

        await reader.decodeFromVideoDevice(
          backCamera.deviceId,
          videoRef.current,
          (result, err) => {
            if (!active || !result) return
            active = false
            const isbn = result.getText()
            stopScanner()
            lookUpIsbn(isbn)
          }
        )
      } catch (e) {
        setError('Camera access denied.')
        setStage('idle')
      }
    }

    startScanner()
    return () => { active = false; stopScanner() }
  }, [stage])

  function stopScanner() {
    try { scannerRef.current?.reset() } catch { /* scanner already stopped */ }
    try {
      const stream = videoRef.current?.srcObject
      if (stream) {
        stream.getTracks().forEach(track => track.stop())
        videoRef.current.srcObject = null
      }
    } catch { /* camera already released */ }
  }

  async function lookUpIsbn(isbn) {
    setStage('looking_up')
    setError(null)
    const clean = isbn.replace(/[^0-9Xx]/g, '')
    try {
      const res = await fetch(`/api/isbn/${clean}`)
      if (res.status === 401 || res.status === 403) throw new Error(`Scanned "${clean}" — sign in again to look it up.`)
      if (!res.ok) throw new Error(`Scanned "${clean}" — not found in Google Books or Open Library.`)
      const data = await res.json()
      setForm({ ...EMPTY_FORM, ...data })
      setCaptureMethod('barcode_scan')
    } catch (e) {
      setError(e.message)
      setForm({ ...EMPTY_FORM, isbn_13: clean.length === 13 ? clean : '', isbn_10: clean.length === 10 ? clean : '' })
      setCaptureMethod('barcode_scan')
    }
    setStage('confirm')
  }

  function handleManual() {
    setForm(EMPTY_FORM)
    setCaptureMethod('manual')
    setCoverFile(null)
    setCoverPreviewUrl(null)
    setError(null)
    setOcrWarning(null)
    setStage('confirm')
  }

  // Auto-run OCR when a cover photo is selected
  async function handleCoverAndOCR(e) {
    const file = e.target.files?.[0]
    if (!file) return

    setCoverFile(file)
    setCoverPreviewUrl(URL.createObjectURL(file))
    setCaptureMethod('cover_ocr')
    setError(null)
    setOcrWarning(null)
    setStage('ocr_processing')

    try {
      const fd = new FormData()
      fd.append('file', file)
      const res = await fetch('/api/ocr', { method: 'POST', body: fd })
      const data = await readJson(res)

      if (!res.ok) {
        // OCR failed — go to form anyway, user can fill manually
        setOcrWarning(data.error || 'OCR could not read the cover. Fill in details manually.')
      } else {
        applyOcrData(data)
        const sourceNote = data._enriched_via ? ` (enriched via ${data._enriched_via.replace('_', ' ')})` : ''
        if (data._warning) setOcrWarning(data._warning + sourceNote)
      }
    } catch (e) {
      setOcrWarning('OCR request failed. Fill in details manually.')
    }

    setStage('confirm')
  }

  // Merge OCR result into form — only fill empty fields, never overwrite what user typed
  function applyOcrData(data) {
    setForm(prev => ({
      ...prev,
      title: prev.title || data.title || '',
      subtitle: prev.subtitle || data.subtitle || '',
      author: prev.author || data.author || '',
      publisher: prev.publisher || data.publisher || '',
      publication_year: prev.publication_year || (data.publication_year ? String(data.publication_year) : ''),
      page_count: prev.page_count || (data.page_count ? String(data.page_count) : ''),
      language: prev.language || data.language || '',
      isbn_13: prev.isbn_13 || data.isbn_13 || '',
      isbn_10: prev.isbn_10 || data.isbn_10 || '',
      cover_image_url: prev.cover_image_url || data.cover_image_url || '',
    }))
  }

  // Manual OCR retry from the confirm form
  async function handleRetryOCR() {
    if (!coverFile) return
    setOcrWarning(null)
    setStage('ocr_processing')

    try {
      const fd = new FormData()
      fd.append('file', coverFile)
      const res = await fetch('/api/ocr', { method: 'POST', body: fd })
      const data = await readJson(res)

      if (!res.ok) {
        setOcrWarning(data.error || 'OCR failed again.')
      } else {
        applyOcrData(data)
        if (data._warning) setOcrWarning(data._warning)
      }
    } catch {
      setOcrWarning('OCR request failed.')
    }

    setStage('confirm')
  }

  async function handleSubmit(e) {
    e.preventDefault()
    if (!form.title.trim()) { setError('Title is required.'); return }
    setError(null)
    setOcrWarning(null)
    setStage('saving')

    try {
      const res = await fetch('/api/books', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...form, capture_method: captureMethod }),
      })
      const json = await readJson(res)
      if (res.status === 409 && json.duplicate_id) {
        setNewBookId(json.duplicate_id)
        setError(`Duplicate: ${json.error}`)
        setStage('done')
        return
      }
      if (!res.ok) throw new Error(json.error ?? 'Failed to save.')
      const bookId = json.id
      setNewBookId(bookId)

      // Upload cover photo if we have one
      if (coverFile) {
        setUploadingCover(true)
        try {
          const fd = new FormData()
          fd.append('file', coverFile)
          const res = await fetch(`/api/books/${bookId}/cover`, { method: 'POST', body: fd })
          if (!res.ok) console.error('cover upload failed', bookId, res.status)
        } catch (e) {
          // A failed cover upload must not block the book save; the photo can be added later.
          console.error('cover upload failed', bookId, e?.message)
        }
        setUploadingCover(false)
      }

      setStage('done')
    } catch (e) {
      setError(e.message)
      setStage('confirm')
    }
  }

  function listField(key, label, values) {
    return (
      <div className="field">
        <label htmlFor={`${uid}-${key}`}>{label}</label>
        <select
          id={`${uid}-${key}`}
          value={form[key]}
          onChange={e => setForm(f => ({ ...f, [key]: e.target.value }))}
        >
          {['', ...values].map(v => <option key={v} value={v}>{v || '—'}</option>)}
        </select>
      </div>
    )
  }

  const moreFilled = MORE_FIELDS.filter(([k]) => form[k]).length + (form.credits.length ? 1 : 0)

  function field(key, label, opts = {}) {
    return (
      <div className="field">
        <label htmlFor={`${uid}-${key}`}>{label}</label>
        <input
          id={`${uid}-${key}`}
          type={opts.type ?? 'text'}
          value={form[key]}
          onChange={e => setForm(f => ({ ...f, [key]: e.target.value }))}
          placeholder={opts.placeholder ?? ''}
          required={opts.required}
        />
      </div>
    )
  }

  // ── RENDER ──

  if (stage === 'idle') return (
    <div className="flow-center">
      <p className="flow-hint">How are you adding this book?</p>
      <div className="flow-buttons">
        <button className="btn-primary" onClick={() => { setError(null); setStage('scanning') }}>
          Scan Barcode
        </button>
        <button className="btn-secondary" onClick={() => fileInputRef.current?.click()}>
          Photo of Cover
        </button>
        <button className="btn-secondary" onClick={handleManual}>
          Enter Manually
        </button>
      </div>
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        capture="environment"
        style={{ display: 'none' }}
        onChange={handleCoverAndOCR}
      />
      {error && <p className="flow-error">{error}</p>}
    </div>
  )

  if (stage === 'scanning') return (
    <div className="scanner-wrap">
      <p className="flow-hint">Point camera at the ISBN barcode</p>
      <div className="video-frame">
        <video ref={videoRef} className="scanner-video" />
        <div className="scan-line" />
      </div>
      <button className="btn-ghost" onClick={() => { stopScanner(); setStage('idle') }}>
        Cancel
      </button>
    </div>
  )

  if (stage === 'looking_up') return (
    <div className="flow-center">
      <p className="flow-hint">Looking up ISBN…</p>
    </div>
  )

  if (stage === 'ocr_processing') return (
    <div className="flow-center">
      <p className="flow-hint">Reading cover with AI…</p>
      {coverPreviewUrl && <img src={coverPreviewUrl} alt="Cover" className="cover-preview" />}
    </div>
  )

  if (stage === 'confirm') return (
    <form className="book-form" onSubmit={handleSubmit}>
      <p className="flow-hint">Review and confirm the details</p>
      {error && <p className="flow-error">{error}</p>}
      {ocrWarning && <p className="flow-warning">{ocrWarning}</p>}

      {/* Cover photo section */}
      <div className="cover-section">
        {coverPreviewUrl ? (
          <div className="cover-with-ocr">
            <img src={coverPreviewUrl} alt="Cover" className="cover-preview" />
            <div className="cover-actions">
              <button type="button" className="btn-ghost" onClick={handleRetryOCR}>
                Re-read cover with AI
              </button>
              <button type="button" className="btn-ghost" onClick={() => {
                setCoverFile(null); setCoverPreviewUrl(null)
              }}>
                Remove photo
              </button>
            </div>
          </div>
        ) : form.cover_image_url ? (
          <img src={form.cover_image_url} alt="Cover" className="cover-preview" />
        ) : (
          <button type="button" className="btn-secondary cover-upload-btn" onClick={() => fileInputRef.current?.click()}>
            + Add Cover Photo
          </button>
        )}
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          capture="environment"
          style={{ display: 'none' }}
          onChange={(e) => {
            const file = e.target.files?.[0]
            if (!file) return
            setCoverFile(file)
            setCoverPreviewUrl(URL.createObjectURL(file))
          }}
        />
      </div>

      {/* Read the copyright page: the fields ticked in its review fill this form. */}
      <CopyrightPageScanner
        book={form}
        publisher={form.publisher}
        onApply={chosen => setForm(f => formWithScan(f, chosen))}
      />

      <div className="form-grid">
        {field('title', 'Title *', { required: true })}
        {field('subtitle', 'Subtitle')}
        {field('author', 'Author(s)', { placeholder: 'Several: separate with ;' })}
        {field('publisher', 'Publisher')}
        {field('publication_year', 'Year', { type: 'number', placeholder: 'YYYY' })}
        {listField('edition', 'Edition', EDITIONS)}
        {listField('printing_number', 'Printing', PRINTINGS)}
        {field('page_count', 'Pages', { type: 'number' })}
        {field('language', 'Language', { placeholder: 'en' })}
        {field('isbn_13', 'ISBN-13')}
        {field('isbn_10', 'ISBN-10')}
        {field('cover_image_url', 'Cover Image URL')}
      </div>

      <details className="more-fields">
        <summary>Credits and origin{moreFilled ? ` · ${moreFilled} filled` : ''}</summary>
        <div className="form-grid">
          {MORE_FIELDS.map(([k, label]) => <Fragment key={k}>{field(k, label, k === 'translators' ? { placeholder: 'Several: separate with ;' } : {})}</Fragment>)}
        </div>
        {form.credits.length > 0 && (
          <div className="credit-lines">
            <p className="credit-lines-head">
              Full credits ({form.credits.length})
              <button type="button" className="btn-ghost" onClick={() => setForm(f => ({ ...f, credits: [] }))}>Remove</button>
            </p>
            <ul>
              {form.credits.map((c, i) => (
                <li key={i}>{c.group ? `${c.group} · ` : ''}{c.role}: {c.name}</li>
              ))}
            </ul>
          </div>
        )}
      </details>

      <div className="form-actions">
        <button type="submit" className="btn-primary">
          {uploadingCover ? 'Uploading cover…' : 'Save Book'}
        </button>
        <button type="button" className="btn-ghost" onClick={() => {
          setStage('idle'); setCoverFile(null); setCoverPreviewUrl(null)
          setError(null); setOcrWarning(null)
        }}>Back</button>
      </div>
    </form>
  )

  if (stage === 'saving') return (
    <div className="flow-center">
      <p className="flow-hint">{uploadingCover ? 'Uploading cover…' : 'Saving…'}</p>
    </div>
  )

  if (stage === 'done') return (
    <div className="flow-center">
      {error
        ? <p className="flow-error">{error}</p>
        : <p className="flow-success">Book saved.</p>
      }
      <div className="flow-buttons">
        <Link href={`/books/${newBookId}`} className="btn-primary">View Book</Link>
        <button className="btn-secondary" onClick={() => {
          setForm(EMPTY_FORM); setCoverFile(null); setCoverPreviewUrl(null)
          setError(null); setOcrWarning(null); setStage('idle')
        }}>
          Add Another
        </button>
      </div>
    </div>
  )
}
