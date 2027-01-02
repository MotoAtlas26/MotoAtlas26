import React, { useState, useCallback, useEffect, useMemo } from 'react'
import { db } from '../../../services/db'
import { useDatabase } from '../../../hooks/useDatabase'
import { SectionHeader } from '../../shared'
import * as invoiceParser from '../../../utils/invoiceParser'
import { UploadZone } from './UploadZone'
import { InvoiceRegionSelector } from './InvoiceRegionSelector'
import { ParsedDataPreview } from './ParsedDataPreview'
import { FormFields } from './FormFields'
import { TrashIcon } from '../../shared/Icons'
import { sortAlphabetically } from '../../../utils/sort'
import { formatMotoName } from '../../../utils/formatters'
const { parseInvoiceFile, matchWorkshop, parseFlexibleDate, parseFlexibleAmount, parseFlexibleKm, parseFlexibleInvoiceNumber } = invoiceParser

export const FacturaForm = ({
  motos: motosProp,
  workshops: workshopsProp,
  selectedMotoId: initialSelectedMotoId,
  onSave,
  onCancel,
  initialData = {}
}) => {
  const { getMotorcycles } = useDatabase()

  // ===== ESTADOS (useState) =====
  const [motos, setMotos] = useState(motosProp || [])
  const [workshops, setWorkshops] = useState(workshopsProp || [])
  const [date, setDate] = useState(initialData.date || '')
  const [invoiceNumber, setInvoiceNumber] = useState(initialData.invoiceNumber || '')
  const [odometerKm, setOdometerKm] = useState(initialData.odometerKm || 0)
  const [workshopId, setWorkshopId] = useState(initialData.workshopId || null)
  const [notes, setNotes] = useState(initialData.notes || '')
  const [file, setFile] = useState(initialData.file || null)
  const [parsedData, setParsedData] = useState(null)
  const [fileLoading, setFileLoading] = useState(false)
  const [itemsManual, setItemsManual] = useState([])
  const [isSaving, setIsSaving] = useState(false)
  const [validationError, setValidationError] = useState('')
  // Local state for moto selection, initialized from prop (empty for new records, motoId for edit)
  const [selectedMotoId, setSelectedMotoId] = useState(initialData?.motoId || '')
  // Workshop name extracted from invoice PDF for auto-matching in FormFields
  const [initialWorkshopName, setInitialWorkshopName] = useState(initialData?.workshopName || '')

  // Unified items array: combines parsed items + manual items
  const [items, setItems] = useState(() => {
    const parsed = parsedData?.items || []
    const manual = initialData.items || itemsManual || []
    // Normalize parsed items (handle concept/price from PDF parser)
    const normalizedParsed = parsed.map(item => ({
      id: item.id || crypto.randomUUID(),
      description: item.description || item.concept || '',
      quantity: Number(item.quantity) || 1,
      unitPrice: Number(item.unitPrice) || Number(item.price) || 0
    }))
    const normalizedManual = manual.map(item => ({
      id: item.id || crypto.randomUUID(),
      description: item.description || item.concept || '',
      quantity: Number(item.quantity) || 1,
      unitPrice: Number(item.unitPrice) || Number(item.price) || 0
    }))
    return [...normalizedParsed, ...normalizedManual]
  })

  // ===== VALORES COMPUTADOS (useMemo) =====
  const totalAmount = useMemo(() => {
    return items.reduce((acc, item) => {
      const qty = Number(item.quantity) || 0
      const price = Number(item.unitPrice) || 0
      return acc + qty * price
    }, 0)
  }, [items])

  // ===== FUNCIONES (useCallback) =====
  // Add a new empty line
  const handleAddItem = useCallback(() => {
    setItems(prev => [...prev, {
      id: crypto.randomUUID(),
      description: '',
      quantity: 1,
      unitPrice: 0
    }])
  }, [])

  // Delete a line by id
  const handleDeleteItem = useCallback((id) => {
    setItems(prev => prev.filter(item => item.id !== id))
  }, [])

  // Update a line field
  const handleUpdateItem = useCallback((id, field, value) => {
    setItems(prev => prev.map(item =>
      item.id === id ? { ...item, [field]: value } : item
    ))
  }, [])

  // Parse PDF on file select
  const handleFileChange = useCallback(async (e) => {
    const selectedFile = e.target.files?.[0]
    if (!selectedFile) return

    setFile(selectedFile)

    try {
      setParsedData(null)
      setFileLoading(true)
      // Get workshops from DB if not provided
      const workshopsList = workshops || await db.getAllWorkshops()
      const result = await parseInvoiceFile(selectedFile, workshopsList)
      setParsedData(result)
      setFileLoading(false)

      // Workshop matching fallback: si parsed.workshopName viene vacío, busca en workshops de Dexie si algún nombre de taller aparece dentro de parsed.rawText (ignorando mayúsculas y espacios)
      if (!result.workshopName && result.rawText && workshopsList && workshopsList.length > 0) {
        const normalizedRawText = result.rawText.replace(/[\s\-]+/g, '').toLowerCase()
        const matchedWorkshop = workshopsList.find(w => {
          if (!w.name) return false
          const normalizedName = w.name.replace(/[\s\-]+/g, '').toLowerCase()
          return normalizedName.length > 0 && normalizedRawText.includes(normalizedName)
        })
        if (matchedWorkshop) {
          result.workshopName = matchedWorkshop.name
          result.workshopMatch = matchedWorkshop
        }
      }

      // Auto-fill form if data was extracted (only if field is empty - don't overwrite user edits)
      if (result.date && !date) setDate(result.date)
      if (result.invoiceNumber && !invoiceNumber) setInvoiceNumber(result.invoiceNumber)
      if (result.odometerKm !== null && odometerKm === 0) setOdometerKm(result.odometerKm)
      if (result.workshopMatch && !workshopId) setWorkshopId(result.workshopMatch.id)
      if (result.workshopName && !initialWorkshopName) setInitialWorkshopName(result.workshopName)
      if (result.totalAmount !== null && totalAmount === 0) setTotalAmount(result.totalAmount)
      if (result.items && result.items.length > 0 && items.length === 0) {
        // Merge parsed items with manual items, don't overwrite existing
        const parsed = result.items.map(item => ({
          id: item.id || crypto.randomUUID(),
          description: item.description || item.concept || '',
          quantity: Number(item.quantity) || 1,
          unitPrice: Number(item.unitPrice) || Number(item.price) || 0
        }))
        setItems(parsed)
      }

      // Try to match motorcycle by plate from extracted text
      if (result.plate && !selectedMotoId) {
        const motorcycles = await db.motorcycles.toArray()
        const match = motorcycles.find(m =>
          m.plate && m.plate.replace(/[\s\-]+/g, '').toLowerCase() === result.plate.replace(/[\s\-]+/g, '').toLowerCase()
        )
        if (match) {
          setSelectedMotoId(match.id)
        }
      }
    } catch (error) {
      setFileLoading(false)
      console.error('Error parsing invoice PDF:', error)
    }
  }, [workshops, date, invoiceNumber, odometerKm, workshopId, totalAmount, items.length, selectedMotoId])

  // Save invoice
  const handleSave = useCallback(async () => {
    // Validation: moto obligatoria, fecha obligatoria, al menos una línea o importe > 0
    if (!selectedMotoId) {
      setValidationError('Selecciona una moto primero')
      return
    }
    if (!date) {
      setValidationError('La fecha es obligatoria')
      return
    }
    if (items.length === 0 && totalAmount <= 0) {
      setValidationError('Añade al menos una línea de factura o un importe mayor a 0')
      return
    }

    setValidationError('')
    setIsSaving(true)

    const invoiceData = {
      motoId: Number(selectedMotoId),
      workshopId: workshopId || null,
      date: date,
      odometerKm: odometerKm,
      invoiceNumber: invoiceNumber,
      totalAmount: totalAmount,
      notes,
      items: items.map(item => ({
        id: item.id,
        description: item.description,
        quantity: Number(item.quantity) || 1,
        unitPrice: Number(item.unitPrice) || 0
      })),
      fileName: file?.name || '',
      fileMimeType: file?.type || 'application/pdf',
      fileDataUrl: file ? URL.createObjectURL(file) : null
    }

    try {
      await onSave(invoiceData)
    } catch (error) {
      console.error('Error guardando factura:', error)
      setValidationError('Error al guardar la factura. Inténtalo de nuevo.')
    } finally {
      setIsSaving(false)
    }
  }, [selectedMotoId, workshopId, date, odometerKm, invoiceNumber, notes, file, onSave, items, totalAmount])

  // ===== EFECTOS (useEffect) =====
  // Cargar motos reales al montar o si cambian
  useEffect(() => {
    const loadMotos = async () => {
      const data = await getMotorcycles()
      setMotos(data || [])
    }
    loadMotos()
  }, [getMotorcycles])

  // Fallback: cargar talleres si la prop llega vacía
  useEffect(() => {
    if (workshops.length === 0) {
      db.getAllWorkshops().then(data => setWorkshops(data || []))
    }
  }, [workshops.length])

  

  // Reset form when initialData changes (for edit mode)
  useEffect(() => {
    if (initialData) {
      setDate(initialData.date || '')
      setInvoiceNumber(initialData.invoiceNumber || '')
      setOdometerKm(initialData.odometerKm || 0)
      setWorkshopId(initialData.workshopId || null)
      setNotes(initialData.notes || '')
      setFile(initialData.file || null)
      setParsedData(initialData.parsedData || null)
      setItemsManual(initialData.itemsManual || [])
      setSelectedMotoId(initialData.motoId || '')
      // Reset items from initialData
      const parsed = initialData.parsedData?.items || []
      const manual = initialData.items || initialData.itemsManual || []
      const normalizedParsed = parsed.map(item => ({
        id: item.id || crypto.randomUUID(),
        description: item.description || item.concept || '',
        quantity: Number(item.quantity) || 1,
        unitPrice: Number(item.unitPrice) || Number(item.price) || 0
      }))
      const normalizedManual = manual.map(item => ({
        id: item.id || crypto.randomUUID(),
        description: item.description || item.concept || '',
        quantity: Number(item.quantity) || 1,
        unitPrice: Number(item.unitPrice) || Number(item.price) || 0
      }))
      setItems([...normalizedParsed, ...normalizedManual])
    }
  }, [initialData])

  // ===== SORTED LISTS =====
  const sortedMotos = sortAlphabetically(motos, formatMotoName)
  const sortedWorkshops = sortAlphabetically(workshops, (w) => w.name)

  // Handle field extraction from region selector
  const handleFieldExtracted = useCallback((field, value) => {
    if (field === 'date') {
      const parsedDate = parseFlexibleDate(value)
      if (parsedDate) {
        setDate(parsedDate)
      } else {
        setDate(value)
      }
    }
    if (field === 'invoiceNumber') {
      const parsedNumber = parseFlexibleInvoiceNumber(value)
      if (parsedNumber) {
        setInvoiceNumber(parsedNumber)
      } else {
        setInvoiceNumber(value)
      }
    }
    if (field === 'odometerKm') {
      const parsedKm = parseFlexibleKm(value)
      setOdometerKm(parsedKm !== null ? parsedKm : 0)
    }
    if (field === 'totalAmount') {
      const numericValue = parseFlexibleAmount(value)
      if (numericValue !== null && numericValue !== undefined) {
        const valueAsNumber = Number(numericValue)
        // Añadir como línea única si está vacío
        if (items.length === 0) {
          setItems([{
            id: crypto.randomUUID(),
            description: 'Importe total factura',
            quantity: 1,
            unitPrice: valueAsNumber
          }])
        }
      }
    }
    // Auto-match moto by plate
    if (field === 'moto' || !selectedMotoId) {
      const plate = value.replace(/[\s\-]+/g, '').toLowerCase()
      const match = motos.find(m => m.plate && m.plate.replace(/[\s\-]+/g, '').toLowerCase() === plate)
      if (match) setSelectedMotoId(match.id)
    }
    
    // Actualizar parsedData para reflejar cambios en el resumen
    setParsedData(prev => ({
      ...prev,
      [field]: value
    }))
  }, [motos, selectedMotoId, items.length])

  // ===== RENDER =====
  return (
    <div className="invoice-form">
      <SectionHeader
        title={initialData.id ? 'Editar Factura' : 'Subir y Registrar Factura'}
        subtitle="Sube un PDF o imagen para registrar la factura automáticamente"
      />

      {/* PDF Upload Zone */}
      <UploadZone file={file} fileLoading={fileLoading} onFileChange={handleFileChange} parsedData={parsedData} />
      
      {file && !fileLoading && (
        <InvoiceRegionSelector file={file} onFieldExtracted={handleFieldExtracted} />
      )}

      {/* Parsed Data Preview */}
      <ParsedDataPreview parsedData={parsedData} />

      {/* Form Fields */}
      <FormFields
        selectedMotoId={selectedMotoId}
        setSelectedMotoId={setSelectedMotoId}
        workshopId={workshopId}
        setWorkshopId={setWorkshopId}
        date={date}
        setDate={setDate}
        odometerKm={odometerKm}
        setOdometerKm={setOdometerKm}
        invoiceNumber={invoiceNumber}
        setInvoiceNumber={setInvoiceNumber}
        notes={notes}
        setNotes={setNotes}
        motos={sortedMotos}
        workshops={sortedWorkshops}
        initialWorkshopName={initialWorkshopName}
      />

      {/* Líneas de factura - Tabla editable directa */}
      <div className="items-table">
        <h5>Líneas de factura</h5>
        <p className="small-text">
          {parsedData?.items?.length > 0
            ? `${parsedData.items.length} línea(s) detectada(s) del PDF`
            : 'Añade líneas de concepto + precio'}
        </p>

        {/* Cabecera de columnas */}
        <div className="items-header" style={{
          display: 'grid',
          gridTemplateColumns: '1fr 85px 115px 95px 40px',
          gap: '0.6rem',
          fontWeight: 600,
          fontSize: '0.8rem',
          color: 'var(--color-text-secondary)',
          padding: '0.4rem 0',
          borderBottom: '1px solid var(--color-border)'
        }}>
          <span>Descripción / Concepto</span>
          <span>Cant.</span>
          <span>Precio (€)</span>
          <span>Subtotal</span>
          <span></span>
        </div>

        {/* Filas de items */}
        <div className="items-list">
          {items.length === 0 ? (
            <div className="empty-items" style={{
              padding: '1rem',
              textAlign: 'center',
              color: 'var(--color-text-secondary)',
              fontSize: '0.9rem'
            }}>
              No hay líneas. Pulsa "+ Añadir línea" para empezar.
            </div>
          ) : (
            items.map((item) => (
              <div
                key={item.id}
                className="item-row"
                style={{
                  display: 'grid',
                  gridTemplateColumns: '1fr 85px 115px 95px 40px',
                  gap: '0.6rem',
                  alignItems: 'center',
                  padding: '0.5rem 0',
                  borderBottom: '1px solid var(--color-border)'
                }}
              >
                <input
                  type="text"
                  value={item.description}
                  onChange={(e) => handleUpdateItem(item.id, 'description', e.target.value)}
                  placeholder="Ej. Cambio aceite y filtro"
                  className="form-input"
                  style={{ fontSize: '0.9rem' }}
                />
                <input
                  type="number"
                  value={item.quantity}
                  onChange={(e) => handleUpdateItem(item.id, 'quantity', Math.max(1, parseInt(e.target.value) || 1))}
                  min="1"
                  step="1"
                  className="form-input"
                  style={{ fontSize: '0.9rem', textAlign: 'center' }}
                />
                <input
                  type="number"
                  value={item.unitPrice}
                  onChange={(e) => handleUpdateItem(item.id, 'unitPrice', Math.max(0, parseFloat(e.target.value) || 0))}
                  min="0"
                  step="0.01"
                  className="form-input"
                  style={{ fontSize: '0.9rem', textAlign: 'right' }}
                />
                <span style={{
                  fontWeight: 600,
                  fontSize: '0.9rem',
                  textAlign: 'right',
                  color: 'var(--color-text)'
                }}>
                  {((Number(item.quantity) || 0) * (Number(item.unitPrice) || 0)).toFixed(2)} €
                </span>
                <button
                  type="button"
                  className="btn btn-danger btn-sm"
                  style={{ padding: '0.25rem', minWidth: 'auto' }}
                  onClick={() => handleDeleteItem(item.id)}
                  title="Eliminar línea"
                >
                  <TrashIcon size={16} />
                </button>
              </div>
            ))
          )}
        </div>

        {/* Botón añadir línea */}
        <button
          type="button"
          className="btn btn-primary btn-sm"
          onClick={handleAddItem}
          style={{ marginTop: '0.75rem' }}
        >
          + Añadir línea
        </button>
      </div>

      {/* Total en tiempo real */}
      <div className="summary-box" style={{
        display: 'flex',
        justifyContent: 'flex-end',
        alignItems: 'center',
        gap: '1rem',
        padding: '1rem',
        background: 'var(--color-bg-elevated)',
        borderRadius: 'var(--radius-md)',
        marginTop: '1rem',
        fontSize: '1.1rem',
        fontWeight: 600
      }}>
        <span>Total:</span>
        <span style={{ color: 'var(--color-primary)' }}>{totalAmount.toFixed(2)} €</span>
      </div>

      {validationError && (
        <div className="validation-error" style={{
          padding: '0.75rem 1rem',
          background: 'var(--color-error-bg, #fef2f2)',
          border: '1px solid var(--color-error-border, #fecaca)',
          borderRadius: 'var(--radius-md)',
          color: 'var(--color-error, #dc2626)',
          fontSize: '0.875rem',
          marginBottom: '1rem'
        }}>
          {validationError}
        </div>
      )}

      <div className="form-actions">
        <button
          type="button"
          className="btn btn-secondary"
          onClick={() => onCancel && onCancel()}
        >
          Cancelar
        </button>
        <button
          type="submit"
          className="btn btn-primary"
          onClick={handleSave}
          disabled={isSaving}
        >
          {isSaving ? 'Guardando...' : (initialData.id ? 'Actualizar' : 'Guardar Factura')}
        </button>
      </div>
    </div>
  )
}

export default FacturaForm