import PageShell from '@/app/components/PageShell'
import NewChefForm from './NewChefForm'
import { ownerAccess } from '@/lib/supabase-server'
import { redirect } from 'next/navigation'

// Owner-only page: its own tab title, and kept out of search results.
export const metadata = { title: 'New chef', robots: { index: false } }

export default async function NewChefPage() {
  // The owner only; the login page asks for the authenticator code when it is due.
  if (await ownerAccess() !== null) redirect('/login')

  return (
    <PageShell active="/chefs">
      <div className="page-header">
        <div>
          <div className="page-eyebrow">Add</div>
          <h1 className="page-title" style={{ fontStyle: 'italic' }}>New Chef</h1>
        </div>
      </div>
      <NewChefForm />
    </PageShell>
  )
}
