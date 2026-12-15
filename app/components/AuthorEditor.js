'use client'

import { fileAs } from '@/lib/author-sort.mjs'
import { useState, useId } from 'react'
import { useRouter } from 'next/navigation'
import { fetchJson } from '@/lib/read-json.mjs'
import { changedFields } from '@/lib/changed-fields.mjs'

const FIELDS = [
  { key: 'full_name', label: 'Full Name', required: true },
  { key: 'sort_name', label: 'Sort Name' },
  { key: 'nationality', label: 'Nationality' },
  { key: 'birth_year', label: 'Birth Year', type: 'number' },
  { key: 'photo_url', label: 'Photo URL', full: true },
  { key: 'bio', label: 'Bio', full: true, textarea: true },
  { key: 'notes', label: 'Notes', full: true, textarea: true },
]

function formFrom(author) {
  return {
    full_name: author.full_name ?? '',
    sort_name: author.sort_name ?? '',
    nationality: author.nationality ?? '',
    birth_year: author.birth_year ?? '',
    photo_url: author.photo_url ?? '',
    bio: author.bio ?? '',
    notes: author.notes ?? '',
  }
}

export default function AuthorEditor({ author }) {
  const uid = useId() // ties each label to its form control (htmlFor / id)
  const router = useRouter()
  const [editing, setEditing] = useState(false)
  const [form, setForm] = useState(() => formFrom(author))
  // What the form held when it was opened; Save sends only the differences.
  const [opened, setOpened] = useState(null)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState(null)

  // Read the author as the page has it now: the bio above may have been
  // rewritten (Refine with AI) since this page loaded.
  function startEdit() {
    const start = formFrom(author)
    setForm(start)
    setOpened(start)
    setError(null)
    setEditing(true)
  }

  async function handleSave() {
    if (!form.full_name.trim()) { setError('Name is required.'); return }
    setSaving(true)
    setError(null)

    const all = {
      full_name: form.full_name.trim(),
      sort_name: form.sort_name.trim() || fileAs(form.full_name),
      nationality: form.nationality.trim() || null,
      birth_year: String(form.birth_year ?? '').trim() || null, // read on the server (lib/fields.mjs)
      photo_url: form.photo_url.trim() || null,
      bio: form.bio.trim() || null,
      notes: form.notes.trim() || null,
    }
    // Only fields changed since opening (lib/changed-fields.mjs), so a bio
    // saved elsewhere on the page is not written back with its old text.
    // A new name with an empty sort name still gets one filed from the name.
    const changed = changedFields(opened, form)
    if ('full_name' in changed && !form.sort_name.trim()) changed.sort_name = ''
    const payload = Object.fromEntries(Object.keys(changed).map(k => [k, all[k]]))
    if (!Object.keys(payload).length) { setSaving(false); setEditing(false); return }

    const { ok, json } = await fetchJson(`/api/authors/${author.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    })
    setSaving(false)
    if (!ok) {
      setError(json.error ?? 'Failed to save.')
      return
    }
    setEditing(false)
    router.refresh()
  }

  if (!editing) {
    return (
      <button className="edit-btn" onClick={startEdit}>
        Edit details
      </button>
    )
  }

  return (
    <div className="author-editor-panel">
      {error && <p className="editor-error">{error}</p>}
      <div className="editor-grid">
        {FIELDS.map(f => (
          <div key={f.key} className={`editor-field${f.full ? ' full' : ''}`}>
            <label htmlFor={`${uid}-${f.key}`}>{f.label}{f.required ? ' *' : ''}</label>
            {f.textarea ? (
              <textarea
                id={`${uid}-${f.key}`}
                value={form[f.key]}
                onChange={e => setForm(p => ({ ...p, [f.key]: e.target.value }))}
                rows={f.key === 'bio' ? 5 : 3}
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
      </div>
      <div className="editor-actions">
        <button className="save-btn" onClick={handleSave} disabled={saving}>
          {saving ? 'Saving…' : 'Save'}
        </button>
        <button className="cancel-btn" onClick={() => { setEditing(false); setError(null) }}>Cancel</button>
      </div>
    </div>
  )
}
