/**
 * Centralized motorcycle models configuration
 * Used across Home, Moto, Facturas, and Settings components
 */

import cfmoto800mtx from '../assets/motos/800MT-X.webp'
import ktm1290 from '../assets/motos/KTM-1290-S-Adv-S.webp'

export const MOTO_MODELS = {
  'cfmoto-800mt-x': {
    id: 'cfmoto-800mt-x',
    name: 'CFMOTO 800MT-X',
    colorTheme: { primary: '#E8A838', secondary: '#1A1A1A' },
    fallbackImage: cfmoto800mtx,
    isCustom: false
  },
  'ktm-1290-super-adventure-s': {
    id: 'ktm-1290-super-adventure-s',
    name: 'KTM 1290 Super Adventure S',
    colorTheme: { primary: '#FF8200', secondary: '#000000' },
    fallbackImage: ktm1290,
    isCustom: false
  }
}

const CUSTOM_MODELS_KEY = 'motoatlas_custom_moto_models'

/**
 * Get custom moto models from localStorage (fallback for migration)
 * @returns {Object} Custom moto models object
 */
export const getCustomMotoModels = () => {
  try {
    const stored = localStorage.getItem(CUSTOM_MODELS_KEY)
    return stored ? JSON.parse(stored) : {}
  } catch {
    return {}
  }
}

/**
 * Save custom moto models to localStorage (fallback for migration)
 * @param {Object} customModels - Custom models object
 */
const saveCustomMotoModels = (customModels) => {
  localStorage.setItem(CUSTOM_MODELS_KEY, JSON.stringify(customModels))
}

const ALIASES_KEY = 'motoatlas_moto_model_aliases'
const HIDDEN_KEY = 'motoatlas_hidden_moto_models'

export const getAliases = () => {
  try { return JSON.parse(localStorage.getItem(ALIASES_KEY) || '{}') } catch { return {} }
}
export const setAlias = (id, name) => {
  const a = getAliases(); a[id] = name; localStorage.setItem(ALIASES_KEY, JSON.stringify(a))
}
export const getHiddenModels = () => {
  try { return JSON.parse(localStorage.getItem(HIDDEN_KEY) || '[]') } catch { return [] }
}
export const hideModel = (id) => {
  const h = getHiddenModels(); if (!h.includes(id)) { h.push(id); localStorage.setItem(HIDDEN_KEY, JSON.stringify(h)) }
}

// In-memory cache for synchronous access
let customModelsCache = null
let cacheLoaded = false

/**
 * Load custom models from IndexedDB into cache (async)
 * @returns {Promise<Object>} Custom models object
 */
export const loadCustomMotoModelsFromDB = async () => {
  try {
    const { getCustomMotoModels } = await import('../hooks/useDatabase')
    const models = await getCustomMotoModels()
    customModelsCache = Object.fromEntries(models.map(m => [m.id, m]))
    cacheLoaded = true
    return customModelsCache
  } catch {
    // Fallback to localStorage
    customModelsCache = getCustomMotoModels()
    cacheLoaded = true
    return customModelsCache
  }
}

/**
 * Get custom moto models (synchronous, uses cache)
 * @returns {Object} Custom moto models object
 */
export const getCustomMotoModelsSync = () => {
  if (!cacheLoaded) {
    customModelsCache = getCustomMotoModels()
    cacheLoaded = true
  }
  return customModelsCache || {}
}

export const getAllMotoModels = () => {
  const customModels = getCustomMotoModelsSync()
  const aliases = getAliases()
  const hidden = getHiddenModels()
  const base = Object.fromEntries(Object.entries(MOTO_MODELS).filter(([id]) => !hidden.includes(id)).map(([id, m]) => [id, { ...m, name: aliases[id] || m.name }]))
  const custom = Object.fromEntries(Object.entries(customModels).map(([id, m]) => [id, { ...m, name: aliases[id] || m.name }]))
  return { ...base, ...custom }
}

export const getMotoModelsArray = () => {
  return Object.values(getAllMotoModels()).sort((a, b) => a.name.localeCompare(b.name, 'es', { sensitivity: 'base' }))
}

/**
 * Get moto model by ID (checks base + custom)
 * @param {string} motoId - Motorcycle ID
 * @returns {Object|null} Moto model object or null if not found
 */
export const getMotoModel = (motoId) => {
  return getAllMotoModels()[motoId] || null
}

/**
 * Add a custom moto model (async, saves to IndexedDB)
 * @param {Object} model - { name, image, colorTheme? }
 * @returns {Promise<string>} The generated ID for the new model
 */
export const addCustomMotoModel = async ({ name, image, colorTheme = { primary: '#E8A838', secondary: '#1A1A1A' } }) => {
  const id = `custom-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`
  const newModel = {
    id,
    name,
    colorTheme,
    fallbackImage: image,
    isCustom: true
  }
  
  try {
    const { saveCustomMotoModel } = await import('../hooks/useDatabase')
    await saveCustomMotoModel(newModel)
    // Update cache
    const cache = getCustomMotoModelsSync()
    cache[id] = newModel
  } catch {
    // Fallback to localStorage
    const customModels = getCustomMotoModelsSync()
    customModels[id] = newModel
    saveCustomMotoModels(customModels)
  }
  return id
}

/**
 * Remove a custom moto model (only custom models can be removed)
 * @param {string} motoId - Motorcycle ID
 * @returns {Promise<boolean>} True if removed, false if not found or not custom
 */
export const removeCustomMotoModel = async (motoId) => {
  const customModels = getCustomMotoModelsSync()
  if (!customModels[motoId] || !customModels[motoId].isCustom) {
    return false
  }
  
  try {
    const { removeCustomMotoModel: removeFromDB } = await import('../hooks/useDatabase')
    await removeFromDB(motoId)
    delete customModels[motoId]
  } catch {
    // Fallback to localStorage
    delete customModels[motoId]
    saveCustomMotoModels(customModels)
  }
  return true
}

/**
 * Get default moto model
 * @returns {Object} Default moto model (CFMOTO 800MT-X)
 */
export const getDefaultMotoModel = () => {
  return MOTO_MODELS['cfmoto-800mt-x']
}