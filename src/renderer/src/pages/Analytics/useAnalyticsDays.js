import { useEffect, useState } from 'react'

// A large history must not send hundreds of filesystem IPC requests at once just because a chart
// page was opened. A modest batch leaves time for scrolling, filters and chart paint between reads.
const LOAD_BATCH_SIZE = 24
const PUBLISH_EVERY_BATCHES = 3

/**
 * Every recorded day's entries, keyed by date, read in small batches only when a chart can use
 * them. Days that cannot be read or parsed are left out. The first batch releases the page; later
 * batches fill its charts without monopolizing the renderer or filesystem IPC queue.
 */
export function useAnalyticsDays(datesWithData, enabled = true) {
  const [loadedData, setLoadedData] = useState({})
  const [loading, setLoading] = useState(enabled && datesWithData.length > 0)

  useEffect(() => {
    if (!enabled || !datesWithData.length) {
      setLoadedData({})
      setLoading(false)
      return undefined
    }
    let aborted = false
    // Keep the previous chart visible when the day index changes; its first fresh batch replaces
    // it shortly, avoiding a blank-grid flash after an ordinary save.
    setLoading(true)

    const readDay = async (dateStr) => {
      const [year, month, day] = dateStr.split('-')
      const result = await window.api.fs.readFile(`${year}/${month}/${day}.json`)
      if (!result.ok) return null
      try {
        return [dateStr, JSON.parse(result.data)]
      } catch (error) {
        console.error(`Failed to parse ${dateStr}:`, error)
        return null
      }
    }

    const loadInBatches = async () => {
      let loaded = {}
      for (let start = 0; start < datesWithData.length; start += LOAD_BATCH_SIZE) {
        const entries = await Promise.all(datesWithData.slice(start, start + LOAD_BATCH_SIZE).map(readDay))
        if (aborted) return
        loaded = { ...loaded, ...Object.fromEntries(entries.filter(Boolean)) }
        const batchNumber = start / LOAD_BATCH_SIZE
        const isLastBatch = start + LOAD_BATCH_SIZE >= datesWithData.length
        // Updating Recharts after every disk batch would rebuild every chart dozens of times on a
        // mature journal. Publish the first results quickly, then coalesce the background updates.
        if (batchNumber % PUBLISH_EVERY_BATCHES === 0 || isLastBatch) setLoadedData(loaded)
        if (start === 0) setLoading(false)
        // Yield a frame between disk batches so interaction can win over background loading.
        await new Promise(resolve => setTimeout(resolve, 0))
      }
    }
    loadInBatches()
    return () => { aborted = true }
  }, [datesWithData, enabled])

  return { loadedData, loading }
}
