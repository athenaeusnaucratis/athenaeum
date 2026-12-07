import { createClient } from '@supabase/supabase-js'

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY

export const supabase = createClient(supabaseUrl, supabaseKey)

// Server-only — never expose this to the client.
// The service-role key is set for Production only. Creating the client
// eagerly without it throws at import time, which broke every Preview build
// (e.g. PR deployments). Without the key, fail only when the admin client is
// actually used, with a message that names the missing variable.
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY
export const supabaseAdmin = serviceKey
  ? createClient(supabaseUrl, serviceKey)
  : new Proxy({}, {
      get() {
        throw new Error('SUPABASE_SERVICE_ROLE_KEY is not set in this environment')
      },
    })