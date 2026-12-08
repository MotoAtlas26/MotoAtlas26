import { useState, useEffect } from 'react'
import { db } from '../../../services/db'
import { sortAlphabetically } from '../../../utils/sort'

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
  workshops,
  disabled = false
}) => {
  const [motosList, setMotosList] = useState(motosProp || [])

  useEffect(() => {
    const loadMotos = async () => {
      const list = await db.motorcycles.toArray()
      setMotosList(list)
      if (list.length > 0 && !selectedMotoId) {
        setSelectedMotoId(list[0].id)
      }
    }
    loadMotos()
  }, [selectedMotoId, setSelectedMotoId])

  const sortedMotos = sortAlphabetically(motosList, (m) => 
    [m.brand || m.marca, m.model || m.modelo, m.name || m.nombre].filter(Boolean).join(' ')
  )
  const sortedWorkshops = sortAlphabetically(workshops, (w) => w.name)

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
          <option value="">-- Selecciona una moto --</option>
          {sortedMotos.map((m) => (
            <option key={m.id} value={m.id}>
              {[m.brand || m.marca, m.model || m.modelo, m.name || m.nombre].filter(Boolean).join(' ') + (m.plate || m.matricula ? ` (${m.plate || m.matricula})` : '')}
            </option>
          ))}
        </select>
      </div>

      <div className="form-group">
        <label>Taller / Origen</label>
        <select
          value={workshopId || ''}
          onChange={(e) => setWorkshopId(e.target.value)}
          className="form-select"
        >
          <option value="">-- Selecciona un taller --</option>
          {sortedWorkshops.map((w) => (
            <option key={w.id} value={w.id}>
              {w.name}
            </option>
          ))}
          <option value="diy">DIY (Mantenimiento propio)</option>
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