'use client'

import { useRef, useState, useId } from 'react'
import { useRouter } from 'next/navigation'
import { usePrivateBook, privateBookChanged } from '@/lib/use-private-book'
import { fetchJson } from '@/lib/read-json.mjs'
import { changedFields } from '@/lib/changed-fields.mjs'
import { EDITIONS, PRINTINGS } from '@/lib/edition.mjs'
import { toNameList } from '@/lib/name-list.mjs'

const FIELDS = [
  { key: 'title', label: 'Title', full: true, required: true },
  { key: 'subtitle', label: 'Subtitle', full: true },
  { key: 'publication_year', label: 'Year', type: 'number' },
  { key: 'edition', label: 'Edition', select: ['', ...EDITIONS] },
  { key: 'printing_number', label: 'Printing', select: ['', ...PRINTINGS] },
  { key: 'page_count', label: 'Pages', type: 'number' },
  { key: 'format', label: 'Format', select: ['', 'Hardcover', 'Paperback', 'Spiral-bound', 'Board Book', 'Ring-bound', 'Leather-bound', 'Loose Leaf', 'Mass Market', 'Trade Paperback'] },
  { key: 'language', label: 'Language', select: ['', 'English', 'French', 'German', 'Spanish', 'Italian', 'Portuguese', 'Dutch', 'Russian', 'Chinese', 'Japanese', 'Korean', 'Arabic', 'Turkish', 'Persian', 'Hebrew', 'Greek', 'Latin', 'Swedish', 'Norwegian', 'Danish', 'Finnish', 'Polish', 'Czech', 'Hungarian', 'Romanian', 'Thai', 'Vietnamese', 'Indonesian', 'Hindi', 'Other'] },
  { key: 'original_language', label: 'Original Language', select: ['', 'English', 'French', 'German', 'Spanish', 'Italian', 'Portuguese', 'Dutch', 'Russian', 'Chinese', 'Japanese', 'Korean', 'Arabic', 'Turkish', 'Persian', 'Hebrew', 'Greek', 'Latin', 'Swedish', 'Norwegian', 'Danish', 'Finnish', 'Polish', 'Czech', 'Hungarian', 'Romanian', 'Thai', 'Vietnamese', 'Indonesian', 'Hindi', 'Other'] },
  { key: 'country_of_origin', label: 'Country', select: ['', 'United States', 'United Kingdom', 'France', 'Germany', 'Italy', 'Spain', 'Canada', 'Australia', 'India', 'Japan', 'China', 'South Korea', 'Brazil', 'Mexico', 'Netherlands', 'Belgium', 'Switzerland', 'Austria', 'Sweden', 'Norway', 'Denmark', 'Finland', 'Poland', 'Russia', 'Turkey', 'Iran', 'Israel', 'Greece', 'Portugal', 'Ireland', 'New Zealand', 'Singapore', 'Thailand', 'Other'] },
  { key: 'condition', label: 'Condition', select: ['', 'mint', 'very_good', 'good', 'fair', 'poor'] },
  { key: 'location', label: 'Location', select: ['', 'SF', 'PH'] },
  { key: 'isbn_13', label: 'ISBN-13' },
  { key: 'isbn_10', label: 'ISBN-10' },
  // estimated_value_usd intentionally omitted here — value is managed by the Market Value
  // panel (with history, currency-aware manual entry, and auto lookup). Including it in
  // this raw editor caused stale form state to wipe a freshly-fetched value on Save.
  { key: 'editor', label: 'Editor' },
  { key: 'text_by', label: 'Text' },
  { key: 'photographer', label: 'Photographer' },
  { key: 'cover_photographer', label: 'Cover Photo' },
  { key: 'food_stylist', label: 'Food Stylist' },
  { key: 'designer', label: 'Designer' },
  { key: 'cover_designer', label: 'Cover Design' },
  { key: 'art_director', label: 'Art Director' },
  { key: 'illustrator', label: 'Illustrator' },
  { key: 'cover_image_url', label: 'Cover Image URL', full: true },
  { key: 'description', label: 'Description', full: true, textarea: true },
]

export default function BookEditor({ book, authors, publisher, chefs, restaurants }) {
  const uid = useId() // ties each label to its form control (htmlFor / id)
  const router = useRouter()
  const [editing, setEditing] = useState(false)
  // location is private: it is not in `book`, it comes from the owner-only route.
  // Until it has loaded, Save leaves location out so the stored value is kept.
  const privateFields = usePrivateBook(book.id)
  const [locationKnown, setLocationKnown] = useState(false) // was location loaded when this edit began?

  // authors prop is an array of {id, full_name}. Normalize to array of name strings.
  const initialAuthors = Array.isArray(authors)
    ? authors.map(a => (typeof a === 'string' ? a : a?.full_name)).filter(Boolean)
    : (authors && typeof authors === 'string' && authors !== '—')
      ? authors.split(',').map(s => s.trim()).filter(Boolean)
      : []

  const initialChefs = Array.isArray(chefs)
    ? chefs.map(c => (typeof c === 'string' ? c : c?.full_name)).filter(Boolean)
    : []

  // Seed the multi-entry Translator input from book.translators, a list of names
  // (text[]). One box per name; a comma inside a name stays in its box.
  const initialTranslators = toNameList(book.translators)

  const [form, setForm] = useState({
    title: book.title ?? '',
    subtitle: book.subtitle ?? '',
    publication_year: book.publication_year ?? '',
    edition: book.edition ?? '',
    printing_number: book.printing_number ?? '',
    page_count: book.page_count ?? '',
    format: book.format ?? '',
    language: book.language ?? '',
    original_language: book.original_language ?? '',
    country_of_origin: book.country_of_origin ?? '',
    condition: book.condition ?? '',
    location: privateFields?.location ?? '',
    isbn_13: book.isbn_13 ?? '',
    isbn_10: book.isbn_10 ?? '',
    editor: book.editor ?? '',
    text_by: book.text_by ?? '',
    photographer: book.photographer ?? '',
    cover_photographer: book.cover_photographer ?? '',
    food_stylist: book.food_stylist ?? '',
    designer: book.designer ?? '',
    cover_designer: book.cover_designer ?? '',
    art_director: book.art_director ?? '',
    illustrator: book.illustrator ?? '',
    cover_image_url: book.cover_image_url ?? '',
    description: book.description ?? '',
    publisher: typeof publisher === 'string' && publisher !== '—' ? publisher : '',
    is_signed: !!book.is_signed,
    signed_notes: book.signed_notes ?? '',
  })
  const [authorList, setAuthorList] = useState(initialAuthors.length ? initialAuthors : [''])
  const [chefList, setChefList] = useState(initialChefs.length ? initialChefs : [''])
  const [translatorList, setTranslatorList] = useState(initialTranslators.length ? initialTranslators : [''])
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState(null)
  // What the form held when Edit was opened; Save sends only the differences.
  const [opened, setOpened] = useState(null)
  const [uploadingCover, setUploadingCover] = useState(false)
  const coverInputRef = useRef(null)

  function updateAuthor(idx, value) {
    setAuthorList(prev => prev.map((a, i) => i === idx ? value : a))
  }
  function addAuthor() { setAuthorList(prev => [...prev, '']) }
  function removeAuthor(idx) {
    setAuthorList(prev => prev.length === 1 ? [''] : prev.filter((_, i) => i !== idx))
  }

  function updateChef(idx, value) {
    setChefList(prev => prev.map((a, i) => i === idx ? value : a))
  }
  function addChef() { setChefList(prev => [...prev, '']) }
  function removeChef(idx) {
    setChefList(prev => prev.length === 1 ? [''] : prev.filter((_, i) => i !== idx))
  }

  function updateTranslator(idx, value) {
    setTranslatorList(prev => prev.map((a, i) => i === idx ? value : a))
  }
  function addTranslator() { setTranslatorList(prev => [...prev, '']) }
  function removeTranslator(idx) {
    setTranslatorList(prev => prev.length === 1 ? [''] : prev.filter((_, i) => i !== idx))
  }

  async function handleCoverUpload(e) {
    const file = e.target.files?.[0]
    if (!file) return
    setUploadingCover(true)
    setError(null)
    const fd = new FormData()
    fd.append('file', file)
    const { ok, json } = await fetchJson(`/api/books/${book.id}/cover`, { method: 'POST', body: fd })
    setUploadingCover(false)
    if (!ok) { setError(json.error ?? 'Upload failed'); return }
    setForm(p => ({ ...p, cover_image_url: json.cover_image_url }))
    router.refresh()
  }

  async function handleSave() {
    if (!form.title.trim()) { setError('Title is required.'); return }
    setSaving(true)
    setError(null)

    // Only what was changed since Edit was opened (lib/changed-fields.mjs): the
    // description, cover and other fields can be saved elsewhere on this page,
    // and sending the whole form would write their old values back.
    const payload = changedFields(opened?.form, form)
    const lists = changedFields(
      { authors: opened?.authors, chefs: opened?.chefs, translators: opened?.translators },
      { authors: authorList, chefs: chefList, translators: translatorList })
    if ('authors' in lists) payload.authors = authorList.map(a => a.trim()).filter(Boolean)
    if ('chefs' in lists) payload.chefs = chefList.map(a => a.trim()).filter(Boolean)
    if ('translators' in lists) payload.translators = translatorList.map(a => a.trim()).filter(Boolean)
    if (!locationKnown) delete payload.location
    if (!Object.keys(payload).length) { setSaving(false); setEditing(false); return }

    const { ok, json } = await fetchJson(`/api/books/${book.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    })
    setSaving(false)
    if (!ok) { setError(json.error ?? 'Failed to save.'); return }
    setEditing(false)
    privateBookChanged(book.id)
    router.refresh()
  }

  function startEdit() {
    // Re-sync form state from the LATEST book prop before opening editor.
    // Otherwise stale state can wipe fields updated by Auto Lookup / Refresh from APIs.
    setLocationKnown(!!privateFields)
    const start = {
      title: book.title ?? '',
      subtitle: book.subtitle ?? '',
      publication_year: book.publication_year ?? '',
      edition: book.edition ?? '',
      printing_number: book.printing_number ?? '',
      page_count: book.page_count ?? '',
      format: book.format ?? '',
      language: book.language ?? '',
      original_language: book.original_language ?? '',
      country_of_origin: book.country_of_origin ?? '',
      condition: book.condition ?? '',
      location: privateFields?.location ?? '',
      isbn_13: book.isbn_13 ?? '',
      isbn_10: book.isbn_10 ?? '',
      editor: book.editor ?? '',
      text_by: book.text_by ?? '',
      photographer: book.photographer ?? '',
      cover_photographer: book.cover_photographer ?? '',
      food_stylist: book.food_stylist ?? '',
      designer: book.designer ?? '',
      cover_designer: book.cover_designer ?? '',
      art_director: book.art_director ?? '',
      illustrator: book.illustrator ?? '',
      cover_image_url: book.cover_image_url ?? '',
      description: book.description ?? '',
      publisher: typeof publisher === 'string' && publisher !== '—' ? publisher : '',
      is_signed: !!book.is_signed,
      signed_notes: book.signed_notes ?? '',
    }
    const startAuthors = initialAuthors.length ? initialAuthors : ['']
    const startChefs = initialChefs.length ? initialChefs : ['']
    const startTranslators = initialTranslators.length ? initialTranslators : ['']
    setForm(start)
    setAuthorList(startAuthors)
    setChefList(startChefs)
    setTranslatorList(startTranslators)
    setOpened({ form: start, authors: startAuthors, chefs: startChefs, translators: startTranslators })
    setEditing(true)
  }

  if (!editing) {
    return (
      <button className="edit-btn" onClick={startEdit}>
        Edit
      </button>
    )
  }

  return (
    <div className="editor-panel">
      <style>{`
        .author-row {
          display: flex; gap: 0.5rem; align-items: center;
          margin-bottom: 0.4rem;
        }
        .author-row input { flex: 1; }
        .author-row-remove {
          font-family: var(--mono); font-size: 0.7rem; color: var(--muted);
          background: transparent; border: none; cursor: pointer; padding: 0.2rem 0.4rem;
        }
        .author-row-remove:hover { color: var(--coral); }
        .author-add-btn {
          font-family: var(--mono); font-size: var(--text-min); letter-spacing: 0.08em;
          text-transform: uppercase; color: var(--muted);
          background: transparent; border: 1px dashed var(--rule);
          padding: 0.4rem 0.7rem; cursor: pointer; margin-top: 0.3rem;
          transition: border-color 0.15s, color 0.15s;
        }
        .author-add-btn:hover { border-color: var(--coral); color: var(--coral); }
      `}</style>
      {error && <p className="editor-error">{error}</p>}
      <div className="editor-grid">
        {FIELDS.map(f => (
          <div key={f.key} className={`editor-field${f.full ? ' full' : ''}`}>
            <label htmlFor={`${uid}-${f.key}`}>{f.label}{f.required ? ' *' : ''}</label>
            {f.select ? (
              <select
                id={`${uid}-${f.key}`}
                value={form[f.key]}
                disabled={f.key === 'location' && !locationKnown}
                title={f.key === 'location' && !locationKnown ?'Location had not loaded when editing began; close and reopen Edit to change it.' : undefined}
                onChange={e => setForm(p => ({ ...p, [f.key]: e.target.value }))}
              >
                {f.select.map(v => (
                  <option key={v} value={v}>{v ? v.replace(/_/g, ' ') : '—'}</option>
                ))}
              </select>
            ) : f.textarea ? (
              <textarea
                id={`${uid}-${f.key}`}
                value={form[f.key]}
                onChange={e => setForm(p => ({ ...p, [f.key]: e.target.value }))}
                rows={3}
              />
            ) : (
              <input
                id={`${uid}-${f.key}`}
                type={f.type ?? 'text'}
                value={form[f.key]}
                onChange={e => setForm(p => ({ ...p, [f.key]: e.target.value }))}
              />
            )}
          </div>
        ))}
        <div className="editor-field full">
          <label htmlFor={`${uid}-author-0`}>Author{authorList.filter(Boolean).length > 1 ? 's' : ''}</label>
          {authorList.map((a, i) => (
            <div key={i} className="author-row">
              <input
                type="text"
                id={`${uid}-author-${i}`}
                aria-label={i === 0 ? undefined : `Co-author ${i + 1}`}
                value={a}
                onChange={e => updateAuthor(i, e.target.value)}
                placeholder={i === 0 ? 'Primary author' : `Co-author ${i + 1}`}
              />
              {(authorList.length > 1 || a) && (
                <button type="button" className="author-row-remove" onClick={() => removeAuthor(i)} title="Remove">×</button>
              )}
            </div>
          ))}
          <button type="button" className="author-add-btn" onClick={addAuthor}>+ Add co-author</button>
        </div>
        <div className="editor-field full">
          <label htmlFor={`${uid}-chef-0`}>Chef{chefList.filter(Boolean).length > 1 ? 's' : ''}</label>
          {chefList.map((a, i) => (
            <div key={i} className="author-row">
              <input
                type="text"
                id={`${uid}-chef-${i}`}
                aria-label={i === 0 ? undefined : `Chef ${i + 1}`}
                value={a}
                onChange={e => updateChef(i, e.target.value)}
                placeholder={i === 0 ? 'Chef name' : `Chef ${i + 1}`}
              />
              {(chefList.length > 1 || a) && (
                <button type="button" className="author-row-remove" onClick={() => removeChef(i)} title="Remove">×</button>
              )}
            </div>
          ))}
          <button type="button" className="author-add-btn" onClick={addChef}>+ Add chef</button>
        </div>
        <div className="editor-field full">
          <label htmlFor={`${uid}-translator-0`}>Translator{translatorList.filter(Boolean).length > 1 ? 's' : ''}</label>
          {translatorList.map((a, i) => (
            <div key={i} className="author-row">
              <input
                type="text"
                id={`${uid}-translator-${i}`}
                aria-label={i === 0 ? undefined : `Translator ${i + 1}`}
                value={a}
                onChange={e => updateTranslator(i, e.target.value)}
                placeholder={i === 0 ? 'Translator name' : `Translator ${i + 1}`}
              />
              {(translatorList.length > 1 || a) && (
                <button type="button" className="author-row-remove" onClick={() => removeTranslator(i)} title="Remove">×</button>
              )}
            </div>
          ))}
          <button type="button" className="author-add-btn" onClick={addTranslator}>+ Add translator</button>
        </div>
        <div className="editor-field">
          <label htmlFor={`${uid}-publisher`}>Publisher</label>
          <input
            id={`${uid}-publisher`}
            type="text"
            value={form.publisher}
            onChange={e => setForm(p => ({ ...p, publisher: e.target.value }))}
          />
        </div>
        <div className="editor-field full">
          <label style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', cursor: 'pointer' }}>
            <input
              type="checkbox"
              checked={!!form.is_signed}
              onChange={e => setForm(p => ({ ...p, is_signed: e.target.checked }))}
              style={{ accentColor: 'var(--coral)', width: '18px', height: '18px', cursor: 'pointer' }}
            />
            <span>Signed copy</span>
          </label>
          {form.is_signed && (
            <input
              type="text"
              placeholder="Signed by whom? / where? (optional, e.g. 'Signed by author, title page, 2018')"
              value={form.signed_notes}
              onChange={e => setForm(p => ({ ...p, signed_notes: e.target.value }))}
              style={{ marginTop: '0.5rem' }}
            />
          )}
        </div>
      </div>
      <div className="editor-field full">
        <label htmlFor={`${uid}-cover`}>Cover Photo</label>
        <div style={{ display: 'flex', gap: '1rem', alignItems: 'center' }}>
          <button type="button" className="save-btn" onClick={() => coverInputRef.current?.click()} disabled={uploadingCover}>
            {uploadingCover ? 'Uploading…' : 'Upload Cover'}
          </button>
          <input id={`${uid}-cover`} ref={coverInputRef} type="file" accept="image/*" capture="environment" style={{ display: 'none' }} onChange={handleCoverUpload} />
          {form.cover_image_url && <span style={{ fontFamily: 'DM Mono', fontSize: 'var(--text-min)', color: '#9c8e7e' }}>✓ Cover set</span>}
        </div>
      </div>
      <div className="editor-actions">
        <button className="save-btn" onClick={handleSave} disabled={saving}>
          {saving ? 'Saving…' : 'Save'}
        </button>
        <button className="cancel-btn" onClick={() => setEditing(false)}>Cancel</button>
      </div>
    </div>
  )
}
