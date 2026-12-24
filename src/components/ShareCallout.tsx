import { Link } from 'react-router-dom'

export default function ShareCallout() {
  return (
    <div className="mx-auto mt-12 max-w-xl text-center">
      <p className="text-body text-ink">Have a before and after of your own? Add yours to the storyboard.</p>
      <Link
        to="/share?pair=1"
        className="mt-4 inline-block rounded-full bg-brand px-8 py-3 text-label font-semibold text-on-brand transition-opacity hover:opacity-90"
      >
        Share your before and after
      </Link>
    </div>
  )
}
