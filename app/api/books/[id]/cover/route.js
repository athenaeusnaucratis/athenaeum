import { withRevalidate } from '@/lib/revalidate'
import { supabaseAdmin } from '@/lib/supabase'
import { uploadToCloudinary } from '@/lib/cloudinary'
import { errorResponse } from '@/lib/api-error.mjs'

async function _POST(request, { params }) {
  const { id } = await params
  const formData = await request.formData()
  const file = formData.get('file')

  if (!file) return Response.json({ error: 'No file provided' }, { status: 400 })

  let publicUrl

  try {
    const result = await uploadToCloudinary(file, {
      folder: `athenaeum/${id}`,
      publicId: 'cover',
    })
    publicUrl = result.url
  } catch (cloudErr) {
    // Fallback to Supabase storage
    console.warn('Cloudinary failed, falling back to Supabase:', cloudErr.message)
    const ext = file.name.split('.').pop() ?? 'jpg'
    const path = `${id}.${ext}`

    const { error: uploadError } = await supabaseAdmin.storage
      .from('covers')
      .upload(path, file, { upsert: true, contentType: file.type })

    if (uploadError) return errorResponse('/api/books/[id]/cover', uploadError)

    // The same path is overwritten each time, so the stored URL carries a version:
    // without it a browser or CDN keeps showing the old cover. lib/book-files.mjs
    // drops the query string when it finds the file to delete.
    const { data } = supabaseAdmin.storage.from('covers').getPublicUrl(path)
    publicUrl = `${data.publicUrl}?v=${Date.now()}`
  }

  const { error: updateError } = await supabaseAdmin
    .from('books')
    .update({ cover_image_url: publicUrl })
    .eq('id', id)

  if (updateError) return errorResponse('/api/books/[id]/cover', updateError)

  return Response.json({ cover_image_url: publicUrl })
}

export const POST = withRevalidate(_POST)
