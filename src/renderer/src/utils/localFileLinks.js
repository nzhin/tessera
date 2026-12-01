// Links to files and folders on this computer. They are stored as `file:///...` URLs, so spaces
// and brackets in a path need no special care. The main process checks the path again before it
// opens anything (see src/main/localFiles.js).

const WINDOWS_PATH = /^([A-Za-z]):[\\/](.*)$/s
const WINDOWS_FILE_URL = /^file:\/\/\/([A-Za-z]):\/(.*)$/is
const POSIX_FILE_URL = /^file:\/\/\/([^/].*)$/is
// Characters Windows does not allow in a name, plus control characters.
const WINDOWS_FORBIDDEN_CHARS = /[<>"|?*\u0000-\u001f]/

function cleanSegments(segments, isWindows) {
  if (segments.some(segment => segment === '.' || segment === '..')) return null
  if (isWindows && segments.some(segment => WINDOWS_FORBIDDEN_CHARS.test(segment) || segment.includes(':'))) return null
  return segments
}

function posixSegments(input) {
  if (!(input.startsWith('/Users/') || input.startsWith('/Volumes/')) || input.startsWith('//')) return null
  const segments = input.split('/').filter(Boolean)
  return segments.length > 0 ? cleanSegments(segments, false) : null
}

/** An absolute Windows or POSIX path as a `file:///` URL, or null when it is unsafe. */
export function localPathToFileUrl(input) {
  const value = String(input ?? '').trim()
  const windows = WINDOWS_PATH.exec(value)
  if (windows) {
    const segments = cleanSegments(windows[2].split(/[\\/]+/).filter(Boolean), true)
    if (!segments) return null
    return `file:///${windows[1].toUpperCase()}:/${segments.map(encodeURIComponent).join('/')}`
  }

  const segments = posixSegments(value)
  if (!segments) return null
  return `file:///${segments.map(encodeURIComponent).join('/')}`
}

/** The local path a supported `file:///` URL stands for, or null when it is unsafe. */
export function fileUrlToLocalPath(href) {
  const value = String(href ?? '').trim()
  const windows = WINDOWS_FILE_URL.exec(value)
  const posix = POSIX_FILE_URL.exec(value)
  const rawSegments = windows ? windows[2].split('/').filter(Boolean) : posix ? posix[1].split('/').filter(Boolean) : null
  if (!rawSegments) return null

  let segments
  try {
    segments = rawSegments.map(decodeURIComponent)
  } catch {
    return null
  }
  // An encoded separator would smuggle a folder change past the checks above.
  if (segments.some(segment => /[\\/]/.test(segment))) return null
  const clean = cleanSegments(segments, Boolean(windows))
  if (!clean || (!windows && !['Users', 'Volumes'].includes(clean[0]))) return null
  return windows ? `${windows[1].toUpperCase()}:\\${clean.join('\\')}` : `/${clean.join('/')}`
}

export function isLocalFileHref(href) {
  return fileUrlToLocalPath(href) !== null
}

/** The name to show for a local path: its last segment, or the root for a root path. */
export function localPathLabel(localPath) {
  const value = String(localPath ?? '')
  const parts = value.split(/[\\/]+/).filter(Boolean)
  return parts[parts.length - 1] || (value.startsWith('/') ? '/' : value)
}
