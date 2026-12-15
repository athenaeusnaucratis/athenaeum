import { withRevalidate } from '@/lib/revalidate'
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

  let imageUrl, storagePath

  try {
    // Upload to Cloudinary
    const result = await uploadToCloudinary(file, {
      folder: `athenaeum/${id}`,
      publicId: `${sortOrder}_${Date.now()}`,
    })
    imageUrl = result.url
    storagePath = result.publicId // Store Cloudinary public_id for deletion
  } catch (cloudErr) {
    // Fallback to Supabase storage if Cloudinary not configured
    console.warn('Cloudinary upload failed, falling back to Supabase:', cloudErr.message)
    const ext = (file.name?.split('.').pop() ?? 'jpg').toLowerCase()
    const path = `${id}/${sortOrder}_${Date.now()}.${ext}`

    const { error: uploadErr } = await supabaseAdmin.storage
      .from('covers')
      .upload(path, file, { upsert: true, contentType: file.type })

    if (uploadErr) return errorResponse('/api/books/[id]/images', uploadErr)

    const { data: { publicUrl } } = supabaseAdmin.storage
      .from('covers')
      .getPublicUrl(path)

    imageUrl = publicUrl
    storagePath = `supabase:${path}` // Prefix to distinguish storage backend
  }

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

  if (insertErr) return errorResponse('/api/books/[id]/images', insertErr)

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

  // Then the file. Supabase paths are stored as "supabase:<path>" or bare
  // "<book id>/<file>"; anything outside this book's own folder is left alone.
  const file = storagePathKind(img.storage_path, id)
  let fileDeleted = true
  if (file?.kind === 'supabase') {
    const { error } = await supabaseAdmin.storage.from('covers').remove([file.path])
    if (error) { fileDeleted = false; console.error(`${WHERE} DELETE: row deleted, storage file kept`, file.path, error.message) }
  } else if (file?.kind === 'cloudinary') {
    const r = await deleteFromCloudinary(file.id).catch(e => ({ ok: false, result: e.message }))
    if (!r.ok) { fileDeleted = false; console.error(`${WHERE} DELETE: row deleted, Cloudinary file kept`, file.id, r.result) }
  }

  return Response.json({ ok: true, cover_image_url: next.coverUrl, fileDeleted })
}

export const POST = withRevalidate(_POST)
export const DELETE = withRevalidate(_DELETE)
