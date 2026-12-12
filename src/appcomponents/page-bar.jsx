/**
 * Row of controls at the top of a list page. Below md it is a full-width strip
 * right under the app header that stays in place while the page scrolls; from
 * md up it is a plain row. A page that uses it must be listed in `hasPageBar`
 * (erplayout/nav.js), which drops <main>'s top padding: sticky stops below it.
 *
 * `pinned` keeps it in place on larger screens too, for pages where <main>
 * itself scrolls there. Such a page must also be listed in `hasPinnedPageBar`.
 */
export default function PageBar({ className = 'justify-between', pinned = false, children }) {
  const fromMd = pinned
    ? 'md:mx-0 md:bg-ground md:px-0 md:pb-3 md:pt-8'
    : 'md:static md:mx-auto md:w-full md:max-w-6xl md:bg-transparent md:px-4 md:py-0'
  return (
    <div
      className={`sticky -top-px z-20 -mx-4 flex items-center gap-2 border-b border-line bg-surface px-4 py-2 sm:-mx-8 sm:px-8 md:gap-3 md:border-0 ${fromMd} ${className}`}
    >
      {children}
    </div>
  )
}
