import { Link } from 'react-router-dom'
import lostInSpace from '../../assets/lost-in-space.svg'

/**
 * Shown when the server rejects the stored token (401) instead of the vague
 * "Cannot reach the server" banner, which reads like a network problem when
 * the real one is an expired session. The illustration says "404", so it is
 * labelled as decorative and the heading carries the meaning.
 */
export default function SessionExpiredNotice() {
  return (
    <div
      role="alert"
      className="flex min-h-screen flex-col items-center justify-center bg-ground px-6 py-12 text-center"
    >
      <img
        src={lostInSpace}
        alt=""
        aria-hidden="true"
        className="h-44 w-44 select-none object-contain sm:h-52 sm:w-52"
      />
      <h1 className="mt-6 text-display text-ink">Session expired</h1>
      <p className="mt-3 max-w-md text-body text-muted">
        For your security we sign you out when a session ends. Please sign in
        again to get back to the console.
      </p>
      <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
        <Link
          to="/login"
          className="flex h-11 items-center justify-center rounded-control bg-[#cc785c] px-5 text-body font-semibold text-white outline-none transition-colors hover:bg-[#b36a4e] focus-visible:ring-4 focus-visible:ring-accent/25"
        >
          Sign in again
        </Link>
      </div>
    </div>
  )
}
