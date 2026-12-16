import { withRevalidate } from '@/lib/revalidate'
import { coverAfterReplace } from '@/lib/cover-after-replace.mjs'
import { supabase, supabaseAdmin } from '@/lib/supabase'
import { uploadToCloudinary, deleteFromCloudinary } from '@/lib/cloudinary'
import { storagePathKind } from '@/lib/book-files.mjs'
import { errorResponse } from '@/lib/api-error.mjs'
import { coverAfterDelete } from '@/lib/cover-after-delete.mjs'
import { readJson } from '@/lib/body.mjs'

const MAX_IMAGES = 4
const WHERE = '/api/books/[id]/images'

// Reads use the public client: book_images has a public read policy, and the
// service-role key is not set on Preview deployments.
export async function GET(request, { params }) {
  const { id } = await params
  const { data, error } = await supabase
    .from('book_images')
    .select('*')
    .eq('book_id', id)
    .order('sort_order')

  if (error) return errorResponse('/api/books/[id]/images', error)
  return Response.json(data)
}

async function _POST(request, { params }) {
  const { id } = await params
  const formData = await request.formData()
  const file = formData.get('file')

  if (!file) return Response.json({ error: 'No file provided' }, { status: 400 })

  // Check current image count
  const { data: existing, error: existingError } = await supabaseAdmin
    .from('book_images')
    .select('id')
    .eq('book_id', id)

  if (existingError) return errorResponse(WHERE, existingError)
  if ((existing?.length ?? 0) >= MAX_IMAGES) {
    return Response.json({ error: `Maximum ${MAX_IMAGES} images allowed` }, { status: 400 })
  }

  const sortOrder = existing?.length ?? 0
  const isCover = sortOrder === 0

  const stored = await storeFile(file, id, sortOrder)
  if (stored.error) return errorResponse(WHERE, stored.error)
  const { imageUrl, storagePath } = stored

  // Insert image record
  const { data: img, error: insertErr } = await supabaseAdmin
    .from('book_images')
    .insert({
      book_id: id,
      image_url: imageUrl,
      storage_path: storagePath,
      sort_order: sortOrder,
      is_cover: isCover,
    })
    .select()
    .single()

  if (insertErr) {
    // No row points at the uploaded file, so remove it rather than leave it unused.
    await removeFile(storagePath, id, 'POST: row not saved')
    return errorResponse(WHERE, insertErr)
  }

  // If this is the first image (cover), also update the book's cover_image_url
  // The photo is saved either way; a failed pointer update is logged, not sent
  // back as a failed upload.
  if (isCover) {
    const { error: coverError } = await supabaseAdmin
      .from('books')
      .update({ cover_image_url: imageUrl })
      .eq('id', id)
    if (coverError) console.error(`${WHERE} POST: photo saved, cover pointer not updated`, coverError.message)
  }

  return Response.json(img, { status: 201 })
}

async function _DELETE(request, { params }) {
  const { id } = await params
  const read = await readJson(request)
  if (read.error) return read.error
  const { image_id } = read.body

  if (!image_id) return Response.json({ error: 'image_id required' }, { status: 400 })

  const { data: img, error: imgError } = await supabaseAdmin
    .from('book_images')
    .select('*')
    .eq('id', image_id)
    .eq('book_id', id)
    .maybeSingle()
  if (imgError) return errorResponse(WHERE, imgError)
  if (!img) return Response.json({ error: 'Image not found' }, { status: 404 })

  const { data: book, error: bookError } = await supabaseAdmin
    .from('books')
    .select('cover_image_url')
    .eq('id', id)
    .maybeSingle()
  if (bookError) return errorResponse(WHERE, bookError)

  // The row goes first: a failed file delete then leaves an unused file, never
  // a page pointing at a missing image.
  const { error: deleteError } = await supabaseAdmin.from('book_images').delete().eq('id', image_id)
  if (deleteError) return errorResponse(WHERE, deleteError)

  // Repair only what pointed at this photo (lib/cover-after-delete.mjs). A
  // cropped cover from "Upload Cover" stays.
  const { data: remaining, error: remainingError } = await supabaseAdmin
    .from('book_images')
    .select('id, image_url, is_cover, sort_order')
    .eq('book_id', id)
  if (remainingError) return errorResponse(WHERE, remainingError)

  const next = coverAfterDelete({ coverUrl: book?.cover_image_url ?? null, deleted: img, remaining })
  if (next.promoteId) {
    const { error } = await supabaseAdmin.from('book_images').update({ is_cover: true }).eq('id', next.promoteId)
    if (error) return errorResponse(WHERE, error)
  }
  if (book && next.coverUrl !== book.cover_image_url) {
    const { error } = await supabaseAdmin.from('books').update({ cover_image_url: next.coverUrl }).eq('id', id)
    if (error) return errorResponse(WHERE, error)
  }

  // Then the file.
  const fileDeleted = await removeFile(img.storage_path, id, 'DELETE: row deleted')
  return Response.json({ ok: true, cover_image_url: next.coverUrl, fileDeleted })
}

// Replace a photo's file (a re-crop) in place: the row keeps its id, sort order and cover
// flag, and the photo limit does not apply, since the count does not change. Before, a
// re-crop was an upload plus a delete: refused at 4 of 4 photos, and a re-cropped cover
// lost its place as cover.
async function _PUT(request, { params }) {
  const { id } = await params
  const formData = await request.formData()
  const file = formData.get('file')
  const imageId = formData.get('image_id')
  if (!file || typeof file === 'string') return Response.json({ error: 'No file provided' }, { status: 400 })
  if (!imageId) return Response.json({ error: 'image_id required' }, { status: 400 })

  const { data: img, error: imgError } = await supabaseAdmin
    .from('book_images').select('*').eq('id', imageId).eq('book_id', id).maybeSingle()
  if (imgError) return errorResponse(WHERE, imgError)
  if (!img) return Response.json({ error: 'Image not found' }, { status: 404 })

  const { data: book, error: bookError } = await supabaseAdmin
    .from('books').select('cover_image_url').eq('id', id).maybeSingle()
  if (bookError) return errorResponse(WHERE, bookError)

  const stored = await storeFile(file, id, img.sort_order ?? 0)
  if (stored.error) return errorResponse(WHERE, stored.error)

  const { data: updated, error: updateError } = await supabaseAdmin
    .from('book_images')
    .update({ image_url: stored.imageUrl, storage_path: stored.storagePath })
    .eq('id', imageId)
    .select()
    .single()
  if (updateError) {
    // The row still names the old file; the new one is not used by anything.
    await removeFile(stored.storagePath, id, 'PUT: row not updated, new file')
    return errorResponse(WHERE, updateError)
  }

  // The cover pointer follows only if it named the old file (lib/cover-after-replace.mjs).
  const coverUrl = coverAfterReplace({ coverUrl: book?.cover_image_url ?? null, old: img, newUrl: stored.imageUrl })
  if (book && coverUrl !== book.cover_image_url) {
    const { error } = await supabaseAdmin.from('books').update({ cover_image_url: coverUrl }).eq('id', id)
    if (error) return errorResponse(WHERE, error)
  }

  const fileDeleted = await removeFile(img.storage_path, id, 'PUT: photo replaced, old')
  return Response.json({ ...updated, cover_image_url: coverUrl, fileDeleted })
}

// Store an uploaded file: Cloudinary, or Supabase storage if Cloudinary is not configured.
async function storeFile(file, id, sortOrder) {
  try {
    const result = await uploadToCloudinary(file, {
      folder: `athenaeum/${id}`,
      publicId: `${sortOrder}_${Date.now()}`,
    })
    return { imageUrl: result.url, storagePath: result.publicId } // public_id, for deletion
  } catch (cloudErr) {
    console.warn('Cloudinary upload failed, falling back to Supabase:', cloudErr.message)
    const ext = (file.name?.split('.').pop() ?? 'jpg').toLowerCase()
    const path = `${id}/${sortOrder}_${Date.now()}.${ext}`
    const { error } = await supabaseAdmin.storage
      .from('covers')
      .upload(path, file, { upsert: true, contentType: file.type })
    if (error) return { error }
    const { data: { publicUrl } } = supabaseAdmin.storage.from('covers').getPublicUrl(path)
    return { imageUrl: publicUrl, storagePath: `supabase:${path}` } // prefix names the backend
  }
}

// Delete a stored file. Supabase paths are stored as "supabase:<path>" or bare
// "<book id>/<file>"; anything outside this book's own folder is left alone.
// A failure is logged and reported as false, never thrown.
async function removeFile(storagePath, id, context) {
  const file = storagePathKind(storagePath, id)
  if (file?.kind === 'supabase') {
    const { error } = await supabaseAdmin.storage.from('covers').remove([file.path])
    if (error) { console.error(`${WHERE} ${context} storage file kept`, file.path, error.message); return false }
  } else if (file?.kind === 'cloudinary') {
    const r = await deleteFromCloudinary(file.id).catch(e => ({ ok: false, result: e.message }))
    if (!r.ok) { console.error(`${WHERE} ${context} Cloudinary file kept`, file.id, r.result); return false }
  }
  return true
}

export const POST = withRevalidate(_POST)
export const PUT = withRevalidate(_PUT)
export const DELETE = withRevalidate(_DELETE)
