import { useEffect, useState } from 'react'
import { useApp } from '../../context/AppContext'

// Limiting concurrent disk reads keeps a long timeline responsive while entries load.
const LOAD_BATCH_SIZE = 16

/**
 * Every recorded day's entries, keyed by date, read in small batches whenever the list of recorded
 * days changes. The first batch is enough to render the timeline; later batches fill in while the
 * user can scroll, search and navigate. `setLoading` lets an operation that rewrites days show the
 * spinner meanwhile.
 */
export function useTimelineData() {
  const { datesWithData, readDayData } = useApp()
  const [loading, setLoading] = useState(true)
  const [loadedDates, setLoadedDates] = useState({})

  useEffect(() => {
    if (!datesWithData.length) {
      setLoadedDates({})
      setLoading(false)
      return undefined
    }
    setLoading(true)
    setLoadedDates({})
    let aborted = false

    const loadInBatches = async () => {
      for (let start = 0; start < datesWithData.length; start += LOAD_BATCH_SIZE) {
        const dateBatch = datesWithData.slice(start, start + LOAD_BATCH_SIZE)
        const entries = await Promise.all(dateBatch.map(async (dateStr) => [dateStr, await readDayData(dateStr)]))
        if (aborted) return
        setLoadedDates(current => ({ ...current, ...Object.fromEntries(entries) }))
        // Avoid holding the page behind a spinner while the remaining history is read.
        if (start === 0) setLoading(false)
      }
    }
    loadInBatches()
    return () => { aborted = true }
  }, [datesWithData, readDayData])

  return { loadedDates, loading, setLoading }
}
