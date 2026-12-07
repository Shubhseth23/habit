import { createInitialState, STORAGE_KEY, validateState } from './model.js'

let loadWarning = ''
let saveWarning = ''

export function getLoadWarning() { return loadWarning }
export function getSaveWarning() { return saveWarning }

export function loadState() {
  loadWarning = ''
  try {
    const saved = localStorage.getItem(STORAGE_KEY)
    if (!saved) return createInitialState()
    const result = validateState(JSON.parse(saved))
    if (!result.ok) {
      loadWarning = `Saved garden data could not be validated (${result.errors[0] ?? 'unknown issue'}). A fresh garden is open; export/import is available in Settings.`
      console.warn(loadWarning)
      return createInitialState()
    }
    return result.state
  } catch (error) {
    loadWarning = 'Saved garden data could not be read. A fresh garden is open; your old browser data has not been removed.'
    console.warn('Mosslight local data could not be loaded.', error)
    return createInitialState()
  }
}

export function saveState(state) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
    saveWarning = ''
    return true
  } catch (error) {
    saveWarning = 'This browser could not save more data. Export a backup before closing this tab.'
    console.error('Mosslight local data could not be saved.', error)
    return false
  }
}

export function validateBackup(value) {
  const result = validateState(value)
  return { ok: result.ok, errors: result.errors, state: result.state }
}

export function parseBackup(text) {
  let parsed
  try { parsed = JSON.parse(text) } catch { throw new Error('That file is not valid JSON.') }
  const result = validateState(parsed)
  if (!result.ok) throw new Error(result.errors[0] ?? 'That backup is not valid Mosslight data.')
  return result.state
}

export function downloadBackup(state) {
  const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = `mosslight-backup-${new Date().toISOString().slice(0, 10)}.json`
  link.click()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}
