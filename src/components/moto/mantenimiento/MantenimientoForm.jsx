/**
 * MantenimientoForm - Formulario de registro de mantenimiento
 * Recibe: { motos, workshops, tires, initialData, onSave, onCancel }
 */
import React, { useState, useEffect, useCallback } from 'react'
import { MAINTENANCE_CATEGORIES, SUSPENSION_FIELDS } from './MantenimientoConstants'
import { useDatabase } from '../../../hooks/useDatabase'
import { sortAlphabetically } from '../../../utils/sort'
import { formatMotoName } from '../../../utils/formatters'
import { SuspensionSetupForm } from './SuspensionSetupForm'

export const MantenimientoForm = ({ motos, workshops, tires, initialData, onSave, onCancel }) => {
  const { getWorkshops, getMaintenanceCategories } = useDatabase()
  const [form, setForm] = useState({
    motoId: initialData?.motoId || '',
    workshop: initialData?.workshop || 'Mantenimiento propio (DIY)',
    category: initialData?.category || 'Engrase / Tensión de cadena',
    date: initialData?.date || new Date().toISOString().split('T')[0],
    mileage: initialData?.mileage || 0,
    title: initialData?.title || '',
    description: initialData?.description || '',
    cost: initialData?.cost || 0,
    suspensionSetup: initialData?.suspensionSetup || {}
  })
  const [selectedTireId, setSelectedTireId] = useState('')
  const [workshopsList, setWorkshopsList] = useState([])
  const [categoriesList, setCategoriesList] = useState([])

  // Load workshops from DB on mount
  useEffect(() => {
    const loadWorkshops = async () => {
      const data = await getWorkshops()
      // Normalize names for deduplication: trim + lowercase
      const normalize = (s) => (s || '').trim().toLowerCase()
      const seen = new Set()
      const unique = []
      for (const t of data) {
        const name = t.nombre || t.name || t.taller || ''
        if (!seen.has(normalize(name))) {
          seen.add(normalize(name))
          unique.push(name)
        }
      }
      // Ensure "Mantenimiento propio (DIY)" is included if not present
      const hasDiy = unique.some(t => normalize(t) === 'mantenimiento propio (diy)')
      if (!hasDiy) {
        unique.push('Mantenimiento propio (DIY)')
      }
      // Sort alphabetically in Spanish, case-insensitive, ignoring leading/trailing spaces
      const sorted = unique.sort((a, b) => a.localeCompare(b, 'es', { sensitivity: 'base' }))
      setWorkshopsList(sorted)
    }
    loadWorkshops()
  }, [getWorkshops])

  // Load categories from DB on mount
  useEffect(() => {
    const loadCategories = async () => {
      const data = await getMaintenanceCategories()
      // Normalize names for deduplication: trim + lowercase
      const normalize = (s) => (s || '').trim().toLowerCase()
      const seen = new Set()
      const unique = []
      for (const c of data) {
        const name = c.nombre || c.name || c.category || ''
        if (!seen.has(normalize(name))) {
          seen.add(normalize(name))
          unique.push(name)
        }
      }
      // Sort alphabetically in Spanish, case-insensitive, ignoring leading/trailing spaces
      const sorted = unique.sort((a, b) => a.localeCompare(b, 'es', { sensitivity: 'base' }))
      setCategoriesList(sorted)
    }
    loadCategories()
  }, [getMaintenanceCategories])

  // Reset suspensionSetup when category changes
  useEffect(() => {
    if (SUSPENSION_FIELDS[form.category]) {
      setForm(prev => ({
        ...prev,
        suspensionSetup: { ...SUSPENSION_FIELDS[form.category] }
      }))
    } else {
      setForm(prev => ({ ...prev, suspensionSetup: {} }))
    }
  }, [form.category])

  const handleFieldChange = (e) => {
    const { name, value, type } = e.target
    setForm(prev => ({
      ...prev,
      [name]: type === 'number' ? (value === '' ? 0 : parseFloat(value)) : value
    }))
  }

  const handleSuspensionFieldChange = (section, field, value) => {
    setForm(prev => ({
      ...prev,
      suspensionSetup: {
        ...prev.suspensionSetup,
        [section]: {
          ...prev.suspensionSetup[section],
          [field]: value
        }
      }
    }))
  }

  const handleSubmit = (e) => {
    e.preventDefault()
    onSave({ ...form, motoId: form.motoId ? Number(form.motoId) : form.motoId })
  }

  const sortedMotos = sortAlphabetically(motos, formatMotoName)
  // Workshops are already sorted and deduplicated from DB load above
  const sortedCategories = sortAlphabetically(MAINTENANCE_CATEGORIES, (c) => c)

  return (
    <form onSubmit={handleSubmit} className="card" style={{ padding: 'var(--space-4)' }}>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 'var(--space-3)', marginBottom: 'var(--space-3)' }}>
        <div>
          <span className="form-label">Moto</span>
          <select
            name="motoId"
            value={form.motoId || ''}
            onChange={handleFieldChange}
            className="form-select form-select-md"
          >
            <option value="">Selecciona una moto</option>
            {sortedMotos.map(m => (
              <option key={m.id} value={m.id}>{formatMotoName(m)}</option>
            ))}
          </select>
        </div>
        <div>
          <span className="form-label">Realizado por</span>
          <select
            name="workshop"
            value={form.workshop || ''}
            onChange={handleFieldChange}
            className="form-select form-select-md"
          >
            <option value="">-- Selecciona taller --</option>
            {workshopsList.map(w => (
              <option key={w} value={w}>{w}</option>
            ))}
          </select>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 'var(--space-3)' }}>
        <div>
          <span className="form-label">Categoría</span>
          <select
            name="category"
            value={form.category || MAINTENANCE_CATEGORIES[0]}
            onChange={handleFieldChange}
            className="form-select form-select-md"
          >
            <option value="">-- Selecciona categoría --</option>
            {sortedCategories.map(c => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
        </div>
        <div>
          <span className="form-label">Fecha</span>
          <input
            type="date"
            name="date"
            value={form.date}
            onChange={handleFieldChange}
            className="form-input form-input-md"
          />
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 'var(--space-3)' }}>
        <div>
          <span className="form-label">Kilometraje (km)</span>
          <input
            type="number"
            name="mileage"
            value={form.mileage}
            onChange={handleFieldChange}
            className="form-input form-input-md"
            min="0"
          />
        </div>
        <div>
          <span className="form-label">Título</span>
          <input
            type="text"
            name="title"
            value={form.title || ''}
            onChange={handleFieldChange}
            className="form-input form-input-md"
            placeholder="Ej. Engrase cadena tras ruta lluvia"
          />
        </div>
      </div>

      <div style={{ marginTop: 'var(--space-3)' }}>
        <span className="form-label">Descripción / Piezas sustituidas</span>
        <textarea
          name="description"
          value={form.description || ''}
          onChange={handleFieldChange}
          className="form-input form-input-md"
          rows={3}
          placeholder="Piezas sustituidas, observaciones, etc."
        ></textarea>
      </div>

      <div style={{ marginTop: 'var(--space-3)' }}>
        <span className="form-label">Coste (€, 0 si es ajuste/engrase)</span>
        <input
          type="number"
          name="cost"
          value={form.cost}
          onChange={handleFieldChange}
          className="form-input form-input-md"
          min="0"
          step="0.01"
          placeholder="0 para ajustes sin gasto"
        />
      </div>

      {/* Bloque técnico de suspensiones/presiones - se renderiza según la categoría seleccionada */}
      {(form.category === 'Reglaje / Tarado de suspensiones' || form.category === 'Neumáticos y presiones') && (
        <SuspensionSetupForm
          category={form.category}
          setup={form.suspensionSetup}
          onFieldChange={handleSuspensionFieldChange}
          tires={tires}
          selectedTireId={selectedTireId}
          setSelectedTireId={setSelectedTireId}
        />
      )}

      <div style={{ marginTop: 'var(--space-4)', display: 'flex', justifyContent: 'flex-end', gap: 'var(--space-2)' }}>
        <button
          type="submit"
          className="btn btn-primary"
        >
          Guardar Mantenimiento
        </button>
        <button
          type="button"
          className="btn btn-secondary"
          onClick={onCancel}
        >
          Cancelar
        </button>
      </div>
    </form>
  )
}