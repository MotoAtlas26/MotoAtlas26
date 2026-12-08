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
 * Get custom moto models from localStorage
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
 * Save custom moto models to localStorage
 * @param {Object} customModels - Custom models object
 */
const saveCustomMotoModels = (customModels) => {
  localStorage.setItem(CUSTOM_MODELS_KEY, JSON.stringify(customModels))
}

/**
 * Get all moto models (base + custom) as object
 * @returns {Object} Combined moto models
 */
export const getAllMotoModels = () => {
  const customModels = getCustomMotoModels()
  return { ...MOTO_MODELS, ...customModels }
}

/**
 * Get all moto models as array for select options (base + custom)
 * @returns {Array} Array of moto model objects
 */
export const getMotoModelsArray = () => {
  return Object.values(getAllMotoModels())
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
 * Add a custom moto model
 * @param {Object} model - { name, image, colorTheme? }
 * @returns {string} The generated ID for the new model
 */
export const addCustomMotoModel = ({ name, image, colorTheme = { primary: '#E8A838', secondary: '#1A1A1A' } }) => {
  const customModels = getCustomMotoModels()
  const id = `custom-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`
  const newModel = {
    id,
    name,
    colorTheme,
    fallbackImage: image,
    isCustom: true
  }
  customModels[id] = newModel
  saveCustomMotoModels(customModels)
  return id
}

/**
 * Remove a custom moto model (only custom models can be removed)
 * @param {string} motoId - Motorcycle ID
 * @returns {boolean} True if removed, false if not found or not custom
 */
export const removeCustomMotoModel = (motoId) => {
  const customModels = getCustomMotoModels()
  if (!customModels[motoId] || !customModels[motoId].isCustom) {
    return false
  }
  delete customModels[motoId]
  saveCustomMotoModels(customModels)
  return true
}

/**
 * Get default moto model
 * @returns {Object} Default moto model (CFMOTO 800MT-X)
 */
export const getDefaultMotoModel = () => {
  return MOTO_MODELS['cfmoto-800mt-x']
}