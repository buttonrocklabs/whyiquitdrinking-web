import type { ReactNode } from 'react'
import Footer from '@/components/Footer'
import NavBar from '@/components/NavBar'

/**
 * While true, both legal pages carry a banner saying they are an unreviewed draft.
 * Flip it to false in the same change that fills the blanks and publishes the final text.
 */
const SHOW_DRAFT_BANNER = true

/** A visible placeholder for something only Greg and Brad (or a lawyer) can fill in. */
export function Blank({ children }: { children: ReactNode }) {
  return (
    <mark className="rounded bg-brand/15 px-1 text-ink" data-blank>
      [Blank: {children}]
    </mark>
  )
}

export function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mt-10">
      <h2 className="font-serif text-h2 text-ink">{title}</h2>
      <div className="mt-3 flex flex-col gap-3 text-body text-ink">{children}</div>
    </section>
  )
}

export function List({ children }: { children: ReactNode }) {
  return <ul className="flex list-disc flex-col gap-2 pl-6">{children}</ul>
}

export default function LegalPage({
  title,
  updated,
  children,
}: {
  title: string
  updated: ReactNode
  children: ReactNode
}) {
  return (
    <div className="flex min-h-screen flex-col">
      <NavBar />
      <main className="flex-1">
        <article className="mx-auto max-w-3xl px-6 py-12">
          {SHOW_DRAFT_BANNER && (
            <p
              role="note"
              className="mb-8 rounded-md border border-line bg-surface-raised p-4 text-label text-ink"
            >
              Draft. This text has not been reviewed by a lawyer and is not final. It goes live only after Greg and
              Brad have read it.
            </p>
          )}
          <h1 className="font-serif text-h1 text-ink">{title}</h1>
          <p className="mt-2 text-caption text-ink-muted">Last updated: {updated}</p>
          {children}
        </article>
      </main>
      <Footer />
    </div>
  )
}
