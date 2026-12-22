/**
 * Crisis and help resources (WIQD-28.3). US only. Numbers and names checked 2026-12-22 against
 * 988lifeline.org and samhsa.gov/find-help/helplines/national-helpline.
 * "footer" sits on the dark footer band; "card" sits on the light share flow.
 */
export default function HelpResources({ variant }: { variant: 'footer' | 'card' }) {
  const onDark = variant === 'footer'
  const link = onDark ? 'font-semibold underline hover:no-underline' : 'font-semibold text-brand underline hover:no-underline'

  return (
    <section
      aria-labelledby={`help-resources-${variant}`}
      className={
        onDark
          ? 'border-b border-white/20 pb-6 text-caption text-on-trust'
          : 'mt-6 rounded-md border border-line bg-surface-raised px-4 py-5 text-label text-ink-muted sm:px-8'
      }
    >
      <h2 id={`help-resources-${variant}`} className={onDark ? 'font-serif text-body text-on-trust' : 'font-serif text-body text-ink'}>
        Need help right now?
      </h2>
      <ul className="mt-2 flex list-none flex-col gap-2">
        <li>
          <strong className="font-semibold">988 Suicide &amp; Crisis Lifeline:</strong>{' '}
          <a href="tel:988" className={link}>
            call 988
          </a>{' '}
          or{' '}
          <a href="sms:988" className={link}>
            text 988
          </a>
          . Free, private, open 24 hours a day. If you are in immediate danger, call 911.
        </li>
        <li>
          <strong className="font-semibold">SAMHSA National Helpline:</strong>{' '}
          <a href="tel:+18006624357" className={link}>
            1-800-662-4357
          </a>{' '}
          (1-800-662-HELP). Free, private, open 24 hours a day, in English and Spanish. They help you find treatment and
          support for alcohol and drug use.
        </li>
      </ul>
      <p className="mt-2">
        These are US resources only. This site shares personal stories and is not medical advice.
      </p>
    </section>
  )
}
