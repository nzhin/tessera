import fs from 'node:fs'
import path from 'node:path'

// Links in notes may point at files on this computer. Following one never runs anything: only
// plain data files (photos, text) are handed to the system's default viewer, and everything
// else is only revealed in the system file manager, where the user decides what to do with it.
export const OPENABLE_EXTENSIONS = new Set([
  '.jpg', '.jpeg', '.png', '.webp', '.gif', '.bmp', '.heic', '.heif', '.avif', '.tif', '.tiff',
  '.txt', '.md', '.csv', '.log'
])

const DRIVE_PATH = /^[A-Za-z]:[\\/]/
// Characters Windows does not allow in a name, plus control characters.
const WINDOWS_FORBIDDEN_CHARS = /[<>"|?*\u0000-\u001f]/
const MAX_PATH_LENGTH = 1024

// The same link opened twice within this long (a double click) opens once.
const DUPLICATE_OPEN_WINDOW_MS = 1200
let lastOpen = { path: '', time: 0 }

function isWindowsPath(input) {
  return DRIVE_PATH.test(input)
}

function parseWindowsPath(input) {
  if (!isWindowsPath(input) || WINDOWS_FORBIDDEN_CHARS.test(input)) return null
  if (input.slice(2).includes(':')) return null
  const segments = input.slice(3).split(/[\\/]+/)
  if (segments.some(segment => segment === '.' || segment === '..')) return null
  return path.win32.normalize(input)
}

function isAllowedPosixPath(input) {
  return input.startsWith('/Users/') || input.startsWith('/Volumes/')
}

function parsePosixPath(input) {
  // Reject network-style paths while allowing paths on a locally mounted volume, including
  // /Volumes/DriveName. A link is always absolute and may not walk upwards through folders.
  if (!isAllowedPosixPath(input) || input.startsWith('//') || input.includes('\u0000')) return null
  const segments = input.split('/').filter(Boolean)
  if (segments.length === 0 || segments.some(segment => segment === '.' || segment === '..')) return null
  return path.posix.normalize(input)
}

/**
 * The normalized form of a local path from a link, or null when it is not one we follow.
 * Windows accepts only absolute drive paths; macOS and Linux accept only absolute POSIX paths.
 * Network shares, relative paths and `..` segments are refused on every platform.
 */
export function parseLocalFilePath(input) {
  if (typeof input !== 'string' || input.length === 0 || input.length > MAX_PATH_LENGTH) return null
  return isWindowsPath(input) ? parseWindowsPath(input) : parsePosixPath(input)
}

/** Whether the file's own name marks it as a kind we open directly. */
export function isOpenableFile(filePath) {
  const basename = isWindowsPath(filePath) ? path.win32.basename(filePath) : path.posix.basename(filePath)
  // Windows ignores trailing dots and spaces, so "a.exe." is really a.exe.
  if (/[. ]$/.test(basename)) return false
  const ext = isWindowsPath(filePath) ? path.win32.extname(basename) : path.posix.extname(basename)
  return OPENABLE_EXTENSIONS.has(ext.toLowerCase())
}

/**
 * Follows a link to a local path. Resolves to { ok: true, mode } where mode is 'opened' (handed
 * to the default app), 'folder' (opened in the system file manager) or 'revealed' (shown there),
 * or { ok: false, error } with 'invalid-path', 'not-found', 'network-path' or 'open-failed'.
 */
export async function openLocalPath(rawPath, { shell, fsApi = fs, now = Date.now } = {}) {
  const target = parseLocalFilePath(rawPath)
  if (!target) return { ok: false, error: 'invalid-path' }

  let real
  let stat
  try {
    real = await fsApi.promises.realpath(target)
    stat = await fsApi.promises.stat(real)
  } catch {
    return { ok: false, error: 'not-found' }
  }
  if (real.startsWith('\\\\') || real.startsWith('//')) return { ok: false, error: 'network-path' }
  // A symlink from an allowed macOS folder can otherwise resolve to any local path. Validate the
  // final target as well as the link text before asking the operating system to open or reveal it.
  if (!isWindowsPath(target) && !isAllowedPosixPath(real)) return { ok: false, error: 'invalid-path' }

  const time = now()
  if (lastOpen.path === real && time - lastOpen.time < DUPLICATE_OPEN_WINDOW_MS) {
    return { ok: true, mode: 'opened' }
  }
  lastOpen = { path: real, time }

  if (stat.isDirectory()) {
    return (await shell.openPath(real)) ? { ok: false, error: 'open-failed' } : { ok: true, mode: 'folder' }
  }
  // Both the name in the link and the file it resolves to (a shortcut to a program can be
  // named like a photo) must be of an openable kind.
  if (isOpenableFile(target) && isOpenableFile(real)) {
    return (await shell.openPath(real)) ? { ok: false, error: 'open-failed' } : { ok: true, mode: 'opened' }
  }
  shell.showItemInFolder(target)
  return { ok: true, mode: 'revealed' }
}

// For tests: the guard is module state.
export function resetOpenGuard() {
  lastOpen = { path: '', time: 0 }
}
