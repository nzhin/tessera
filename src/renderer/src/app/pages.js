import { lazy } from 'react'

// The record page is the landing page and loads eagerly; the heavier pages (charts, the
// settings tree, ZIP handling) are split out so they only cost startup time when opened.
const pageLoaders = {
  timeline: () => import('../pages/Timeline'),
  calendar: () => import('../pages/Calendar'),
  analytics: () => import('../pages/Analytics'),
  notes: () => import('../pages/Notes'),
  settings: () => import('../pages/Settings')
}

export const Timeline = lazy(pageLoaders.timeline)
export const Calendar = lazy(pageLoaders.calendar)
export const Analytics = lazy(pageLoaders.analytics)
export const Notes = lazy(pageLoaders.notes)
export const Settings = lazy(pageLoaders.settings)

const pageLoaderForPath = {
  '/notes': pageLoaders.notes,
  '/timeline': pageLoaders.timeline,
  '/calendar': pageLoaders.calendar,
  '/analytics': pageLoaders.analytics,
  '/settings': pageLoaders.settings
}

// Start the page's dynamic import as soon as its navigation target is intentional. Import promises
// are shared by the browser, so the lazy component reuses this request when React mounts it.
export function preloadPage(pathname) {
  pageLoaderForPath[pathname]?.().catch(() => {})
}

/**
 * Warm the other page chunks only when the renderer is genuinely idle. A target that the user
 * hovers, focuses, or clicks is still preloaded immediately through `preloadPage`; background
 * warming must never compete with first-screen editing or scrolling.
 */
export function preloadPagesWhenIdle() {
  const queue = Object.values(pageLoaders)
  const next = () => {
    const load = queue.shift()
    if (!load) return
    load().catch(() => {})
    schedule()
  }
  const schedule = () => {
    if (typeof requestIdleCallback === 'function') requestIdleCallback(next)
    else setTimeout(next, 1000)
  }
  setTimeout(schedule, 1000)
}
