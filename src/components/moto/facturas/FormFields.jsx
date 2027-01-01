import { useState, useEffect, useMemo } from 'react'
import { db } from '../../../services/db'
import { sortAlphabetically } from '../../../utils/sort'
import { formatMotoName } from '../../../utils/formatters'

export const FormFields = ({
  selectedMotoId,
  setSelectedMotoId,
  workshopId,
  setWorkshopId,
  date,
  setDate,
  odometerKm,
  setOdometerKm,
  invoiceNumber,
  setInvoiceNumber,
  notes,
  setNotes,
  motos: motosProp,
  workshops: workshopsProp,
  disabled = false,
  initialWorkshopName // Nuevo: nombre de taller extraído de la factura
}) => {
  const [motosList, setMotosList] = useState(motosProp || [])
  const [workshopsList, setWorkshopsList] = useState(workshopsProp || [])
  const [selectedWorkshopFromInvoice, setSelectedWorkshopFromInvoice] = useState('')
  const sortedMotos = useMemo(() => [...motosList].sort((a, b) => formatMotoName(a).localeCompare(formatMotoName(b), 'es', { sensitivity: 'base' })), [motosList])

  useEffect(() => {
    const loadMotos = async () => {
      const list = await db.motorcycles.toArray()
      setMotosList(list)
    }
    loadMotos()
  }, [])

  useEffect(() => {
    const loadWorkshops = async () => {
      const list = await db.workshops.toArray()
      // Deduplicate and sort alphabetically in Spanish
      const deduped = list.filter(
        (w, index, self) =>
          index ===
          self.findIndex(
            (w2) => w2.name.replace(/[\s\-]+/g, '').toUpperCase() === w.name.replace(/[\s\-]+/g, '').toUpperCase()
          )
      )
      const sorted = deduped.sort((a, b) =>
        a.name.localeCompare(b.name, 'es', { sensitivity: 'base' })
      )
      setWorkshopsList(sorted)
    }
    loadWorkshops()
  }, [])

  // Auto-detect workshop from invoice name when initialWorkshopName changes
  useEffect(() => {
    if (initialWorkshopName && workshopsList.length > 0) {
      const normalizedInput = initialWorkshopName.replace(/[\s\-]+/g, '').toUpperCase()
      // Try to find exact match
      const match = workshopsList.find(
        (w) => w.name.replace(/[\s\-]+/g, '').toUpperCase() === normalizedInput
      )
      if (match) {
        setSelectedWorkshopFromInvoice(match.id)
      } else {
        // Try fuzzy match - check if any workshop contains the input
        const fuzzyMatch = workshopsList.find((w) =>
          w.name.replace(/[\s\-]+/g, '').toUpperCase().includes(normalizedInput) ||
          normalizedInput.includes(w.name.replace(/[\s\-]+/g, '').toUpperCase())
        )
        if (fuzzyMatch) {
          setSelectedWorkshopFromInvoice(fuzzyMatch.id)
        }
      }
    }
  }, [initialWorkshopName, workshopsList])

  // Compute sorted workshops with the "Selecciona un taller" option first
  const sortedWorkshops = useMemo(() => {
    const base = workshopsList.map((w) => ({ ...w, label: w.name }))
    return [
      { label: '-- Selecciona un taller --', value: '' },
      ...base.sort((a, b) =>
        a.label.localeCompare(b.label, 'es', { sensitivity: 'base' })
      )
    ]
  }, [workshopsList])

  return (
    <div className="form-grid" style={{
      display: 'grid',
      gridTemplateColumns: 'repeat(2, 1fr)',
      gap: '1rem'
    }}>
      {/* Fila 1: Moto | Taller / Origen */}
      <div className="form-group">
        <label>Moto</label>
        <select
          value={selectedMotoId || ''}
          onChange={(e) => setSelectedMotoId(e.target.value)}
          className="form-select"
        >
          <option value="">Selecciona una moto</option>
          {sortedMotos.map((m) => (
            <option key={m.id} value={m.id}>
              {formatMotoName(m)}
            </option>
          ))}
        </select>
      </div>

      <div className="form-group">
        <label>Taller / Origen</label>
        <select
          value={workshopId !== undefined ? workshopId : selectedWorkshopFromInvoice !== '' ? selectedWorkshopFromInvoice : ''}
          onChange={(e) => setWorkshopId(e.target.value)}
          className="form-select"
        >
          <option value="">-- Selecciona un taller --</option>
          {sortedWorkshops.map((w) => (
            <option key={w.value} value={w.value}>
              {w.label}
            </option>
          ))}
          {/* Opción temporal si el taller no está en Dexie pero viene de la factura */}
          {initialWorkshopName && selectedWorkshopFromInvoice === '' && (
            <option value="temp_{initialWorkshopName.replace(/[\s\-]+/g, '_')}">
              {initialWorkshopName}
            </option>
          )}
        </select>
      </div>

      {/* Fila 2: Fecha | Kilómetros actuales */}
      <div className="form-group">
        <label>Fecha</label>
        <input
          type="date"
          value={date}
          onChange={(e) => setDate(e.target.value)}
          className="form-input"
        />
      </div>

      <div className="form-group">
        <label>Kilómetros actuales</label>
        <input
          type="number"
          value={odometerKm}
          onChange={(e) => setOdometerKm(parseFloat(e.target.value) || 0)}
          className="form-input"
          min="0"
          step="1"
          placeholder="Ej: 15240"
        />
      </div>

      {/* Fila 3: Nº Factura | Notas */}
      <div className="form-group">
        <label>Nº Factura</label>
        <input
          type="text"
          value={invoiceNumber}
          onChange={(e) => setInvoiceNumber(e.target.value)}
          className="form-input"
          placeholder="Ej: F-2024-001"
        />
      </div>

      <div className="form-group">
        <label>Notas</label>
        <textarea
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          className="form-textarea"
          rows={2}
          placeholder="Notas adicionales..."
          style={{ minHeight: '60px' }}
        ></textarea>
      </div>
    </div>
  )
}

export default FormFields