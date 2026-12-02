import { useCallback, useState } from 'react'
import { dropEmptyEntries } from '../utils/dayEntries'

// A day lives in <year>/<month>/<day>.json under the data directory.
const dayPath = (dateStr) => {
  const [year, month, day] = dateStr.split('-')
  return `${year}/${month}/${day}.json`
}

/**
 * Reading and writing the records of a day, and the list of days that have any (`datesWithData`,
 * used by the calendar, the timeline and the number defaults).
 */
export function useDayStorage() {
  const [datesWithData, setDatesWithData] = useState([])

  // A day that does not exist is empty. A day whose file exists but cannot be read or parsed is NOT:
  // this throws, so the caller never mistakes it for an empty day and saves over it. Entries with
  // nothing in them are left out so they never show up on the record page.
  const readDayDataStrict = useCallback(async (dateStr) => {
    const result = await window.api.fs.readFile(dayPath(dateStr))
    if (!result.ok) {
      if (result.code === 'ENOENT') return {}
      throw new Error(`无法读取 ${dateStr} 的记录文件：${result.error}`)
    }
    try {
      return dropEmptyEntries(JSON.parse(result.data))
    } catch (error) {
      console.error(`Failed to parse data for ${dateStr}:`, error)
      throw new Error(`${dateStr} 的记录文件内容已损坏，无法解析`)
    }
  }, [])

  // For listings and look-ups that can simply skip a day they cannot read.
  const readDayData = useCallback(async (dateStr) => {
    try {
      return await readDayDataStrict(dateStr)
    } catch {
      return {}
    }
  }, [readDayDataStrict])

  const refreshDates = useCallback(async () => {
    // `scanDates` has already found each JSON day file. Do not immediately reread and parse every
    // one during startup: a long history made the landing screen wait on hundreds of extra IPC
    // round-trips. Empty day files are harmless in the date index and disappear on their next save.
    const dates = await window.api.fs.scanDates()
    setDatesWithData(dates)
    return dates
  }, [])

  // Empty entries are not written; a day left with none has its file removed.
  const writeDayData = useCallback(async (dateStr, data) => {
    const cleaned = dropEmptyEntries(data)
    const hasRealContent = Object.keys(cleaned).length > 0
    const result = hasRealContent
      ? await window.api.fs.writeFile(dayPath(dateStr), JSON.stringify(cleaned, null, 2))
      : await window.api.fs.deleteFile(dayPath(dateStr))

    if (result.ok) {
      setDatesWithData(prev => {
        if (hasRealContent) return prev.includes(dateStr) ? prev : [...prev, dateStr]
        return prev.filter(d => d !== dateStr)
      })
    }
    return result
  }, [])

  return { datesWithData, refreshDates, readDayData, readDayDataStrict, writeDayData }
}
