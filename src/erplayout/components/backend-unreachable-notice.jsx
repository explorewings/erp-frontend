import backendUnreachableArt from '../../assets/backend-unreachable.svg'

/**
 * Full-viewport state shown when the backend cannot be reached at all: fetch
 * failures on the access endpoint, twice in a row. Rendered by ErpLayout with
 * the sidebar and topbar removed, so nothing but this screen remains. The art
 * says "404", so it is labelled decorative and the heading carries the
 * meaning. Recovery is automatic: the auth provider keeps probing, and the
 * button below simply triggers a probe immediately.
 */
export default function BackendUnreachableNotice({ onRetry }) {
  return (
    <div
      role="alert"
      className="flex min-h-screen flex-col items-center justify-center px-6 py-12 text-center"
    >
      <img
        src={backendUnreachableArt}
        alt=""
        aria-hidden="true"
        className="h-44 w-44 select-none object-contain sm:h-52 sm:w-52"
      />
      <h1 className="mt-6 text-display text-ink">Can’t reach the server</h1>
      <p className="mt-3 max-w-md text-body text-muted">
        The console can’t connect to the Explore Wings API right now. This is
        usually a brief outage. Your session is safe, and this screen clears
        itself once the server answers again.
      </p>
      <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
        <button
          type="button"
          onClick={onRetry}
          className="flex h-11 items-center justify-center rounded-control bg-[#cc785c] px-5 text-body font-semibold text-white outline-none transition-colors hover:bg-[#b36a4e] focus-visible:ring-4 focus-visible:ring-accent/25"
        >
          Try again
        </button>
      </div>
      <p className="mt-4 text-meta text-muted">
        If this keeps happening, check that the API service is running.
      </p>
    </div>
  )
}
