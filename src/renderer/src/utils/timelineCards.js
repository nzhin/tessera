import { endOfDay, parseISO, startOfDay } from 'date-fns'
import { favoriteKey } from './favorites'
import { extractPlainText } from './richText'

// Turning the recorded days into the cards the timeline lists. `loadedDates` maps a date to that
// day's entries ({ [sectionId]: { value } }).

export function countWords(text) {
  if (!text) return 0
  return text.replace(/\s+/g, '').length
}

// A short stretch of `text` around the first match of `query` (or its start), with "..." where
// it was cut.
export function getSnippet(text, query, maxLen = 120) {
  if (!query) return text?.slice(0, maxLen) || ''
  const index = text?.toLowerCase().indexOf(query.toLowerCase()) ?? -1
  if (index === -1) return text?.slice(0, maxLen) || ''
  const start = Math.max(0, index - 40)
  const end = Math.min(text.length, index + query.length + 80)
  return (start > 0 ? '...' : '') + text.slice(start, end) + (end < text.length ? '...' : '')
}

function isInDateRange(dateStr, dateFrom, dateTo) {
  const date = parseISO(dateStr)
  if (dateFrom && date < startOfDay(parseISO(dateFrom))) return false
  if (dateTo && date > endOfDay(parseISO(dateTo))) return false
  return true
}

// Each background batch replaces the outer `loadedDates` object but keeps the parsed day objects.
// Cache the derived facts by that day object so adding day 401 never reparses days 1–400.
const entryFactsCache = new WeakMap()

// Extract each stored rich-text value once per card. Timeline filtering used to repeatedly parse the
// same document for search, snippets and word counts, which becomes noticeable with a long history.
function buildEntryFacts(dayData, sections, sectionById) {
  const cached = entryFactsCache.get(dayData)
  if (cached?.sections === sections) return cached.facts

  const facts = new Map(Object.entries(dayData).flatMap(([id, entry]) => {
    const section = sectionById.get(id)
    if (!section || !entry || entry.value === undefined) return []
    const rawValue = entry.value
    const text = extractPlainText(rawValue)
    return [[id, { sec: section, rawValue, text, wordCount: countWords(text) }]]
  }))
  entryFactsCache.set(dayData, { sections, facts })
  return facts
}

// The sections of one day that pass the filters, each with its text, a snippet and word count.
function matchSections(dateStr, facts, { filterSections, query, onlyFavorites }, favoriteLookup) {
  const sectionIds = filterSections.length === 0 ? [...facts.keys()] : filterSections
  const needle = query.toLowerCase()

  return sectionIds
    .map(id => [id, facts.get(id)])
    .filter(([, fact]) => fact && (!query || fact.text.toLowerCase().includes(needle)))
    .filter(([id]) => !onlyFavorites || favoriteLookup.has(favoriteKey(dateStr, id)))
    .map(([, fact]) => ({ ...fact, snippet: getSnippet(fact.text, query) }))
}

/**
 * The days the timeline lists, in order: those inside the date range with a recorded section that
 * passes the filters (selected sections, text search, favourites only).
 *
 * Each card is { dateStr, dayData, sectionResults, totalWords, recordedSections }; `totalWords`
 * counts the day's text sections only.
 */
export function buildTimelineCards({ datesWithData, loadedDates, sections, filters, favoriteLookup }) {
  const { filterSections, sortDesc, query, dateFrom, dateTo, onlyFavorites } = filters
  const ordered = [...datesWithData].sort((a, b) => (sortDesc ? b.localeCompare(a) : a.localeCompare(b)))
  const sectionById = new Map(sections.map(section => [section.id, section]))

  return ordered.map(dateStr => {
    const dayData = loadedDates[dateStr]
    if (!dayData || !isInDateRange(dateStr, dateFrom, dateTo)) return null

    const facts = buildEntryFacts(dayData, sections, sectionById)
    const sectionResults = matchSections(dateStr, facts, filters, favoriteLookup)
    if (sectionResults.length === 0 && (query || onlyFavorites)) return null
    // With sections selected, days that have none of them are hidden.
    if (sectionResults.length === 0 && filterSections.length > 0) return null

    const recordedSections = [...facts.values()].map(fact => fact.sec)
    if (recordedSections.length === 0) return null
    const totalWords = [...facts.values()].reduce((total, fact) => (
      fact.sec.type === 'number' ? total : total + fact.wordCount
    ), 0)

    return { dateStr, dayData, sectionResults, totalWords, recordedSections }
  }).filter(Boolean)
}
