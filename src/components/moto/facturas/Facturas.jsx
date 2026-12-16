import React, { useState, useEffect, useCallback, useMemo } from 'react'
import { Modal } from '../../shared/Modal'
import { useGPX } from '../../../context/GPXContext'
import { useDatabase } from '../../../hooks/useDatabase'
import { SectionHeader } from '../../shared'
import { useNavigate } from 'react-router-dom'
import { SettingsIcon } from '../../shared/Icons'
import { FacturaForm } from './FacturaForm'
import { FacturaList } from './FacturaList'
import { FacturaViewerModal } from './FacturaViewerModal'
import { sortOptionsAlphabetically, getOptionLabel } from '../../../utils/sort'

export const Facturas = ({ motos: propsMotos, selectedMoto: propsMoto }) => {
  const { selectedMoto: contextMoto } = useGPX()
  const selectedMoto = propsMoto?.id || contextMoto
  const navigate = useNavigate()
  const {
    saveInvoice,
    getInvoicesByMoto,
    getMotorcycles,
    getWorkshops,
    deleteInvoice
  } = useDatabase()
  
  const [invoices, setInvoices] = useState([])
  const [selectedInvoice, setSelectedInvoice] = useState(null)
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(null)
  const [showForm, setShowForm] = useState(false)
  const [editingInvoice, setEditingInvoice] = useState(null)
  const [motos, setMotos] = useState(propsMotos || [])
  const [workshops, setWorkshops] = useState([])
  const sortedMotos = useMemo(() => sortOptionsAlphabetically(motos, getOptionLabel), [motos, getOptionLabel])

  const loadMotos = useCallback(async () => {
    const motosData = await getMotorcycles()
    setMotos(motosData || [])
  }, [getMotorcycles])

  useEffect(() => {
    if (!propsMotos) loadMotos()
  }, [propsMotos, loadMotos])

  const loadWorkshops = useCallback(async () => {
    const workshopsData = await getWorkshops()
    setWorkshops(workshopsData || [])
    return workshopsData
  }, [getWorkshops])

  // Cargar facturas
  const loadInvoices = useCallback(async () => {
    if (!selectedMoto) return
    try {
      const invs = await getInvoicesByMoto(selectedMoto)
      setInvoices(invs)
    } catch (error) {
      console.error('Error cargando facturas:', error)
    }
  }, [selectedMoto, getInvoicesByMoto])

  // Cargar datos iniciales
  useEffect(() => {
    loadMotos()
    loadWorkshops()
    if (selectedMoto) {
      loadInvoices()
    }
  }, [selectedMoto, loadInvoices, loadMotos, loadWorkshops])

  // Cerrar formulario si no hay motos y se estaba editando/creando
  useEffect(() => {
    if (motos.length === 0 && showForm) {
      setShowForm(false)
      setEditingInvoice(null)
    }
  }, [motos.length, showForm])

  const handleDeleteInvoice = async (id) => {
    try {
      await deleteInvoice(id)
      loadInvoices()
      if (selectedInvoice?.id === id) {
        setSelectedInvoice(null)
      }
      setShowDeleteConfirm(null)
    } catch (error) {
      console.error('Error eliminando factura:', error)
    }
  }

  const openInvoice = (invoice) => {
    setSelectedInvoice(invoice)
  }

  const handleOpenNewInvoice = useCallback(async () => {
    try {
      await loadMotos()
      await loadWorkshops()
      setEditingInvoice(null)
      setShowForm(true)
    } catch (error) {
      console.error('Error cargando datos del formulario:', error)
    }
  }, [loadMotos, loadWorkshops])

  const handleEditInvoice = useCallback(async (invoice) => {
    try {
      await loadMotos()
      await loadWorkshops()
      setEditingInvoice(invoice)
      setShowForm(true)
    } catch (error) {
      console.error('Error cargando datos del formulario:', error)
    }
  }, [loadMotos, loadWorkshops])

  const handleSaveInvoice = useCallback(async (invoiceData) => {
    try {
      await saveInvoice(invoiceData)
      loadInvoices()
      setShowForm(false)
      setEditingInvoice(null)
    } catch (error) {
      console.error('Error guardando factura:', error)
      alert('Error al guardar la factura: ' + error.message)
    }
  }, [loadInvoices, saveInvoice])

  // Empty state when no motorcycles
  if (motos.length === 0) {
    return (
      <div className="card" style={{ padding: '2rem', textAlign: 'center', background: 'rgba(251, 191, 36, 0.1)', borderColor: 'rgba(251, 191, 36, 0.3)' }}>
        <SettingsIcon size={48} style={{ color: 'var(--color-primary)', marginBottom: '1rem', display: 'block', margin: '0 auto 1rem' }} />
        <h3 style={{ margin: '0 0 0.5rem', color: 'var(--color-text-primary)' }}>No hay motos en el garaje</h3>
        <p style={{ margin: '0 0 1.5rem', color: 'var(--color-text-secondary)' }}>
          Registra primero una moto en <strong>Configuración → Listados</strong> para poder asociarle facturas
        </p>
        <button
          type="button"
          className="btn btn-primary"
          onClick={() => navigate('/settings?tab=listados&list=motos')}
        >
          <SettingsIcon width={16} height={16} style={{ marginRight: '0.5rem' }} /> Ir al Garaje
        </button>
      </div>
    )
  }

  return (
    <div>
      {/* Cabecera */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem', marginBottom: '1.25rem' }}>
        <div>
          <h2 style={{ margin: 0, color: 'var(--color-text-primary)' }}>Facturas</h2>
          <p style={{ margin: '0.25rem 0 0', fontSize: '0.875rem', color: 'var(--color-text-secondary)' }}>
            Gestión de facturas y documentación
          </p>
        </div>
        {!showForm && (
          <button type="button" className="btn btn-primary" onClick={handleOpenNewInvoice}>
            + Subir Factura
          </button>
        )}
      </div>

      {/* Formulario colapsable */}
      {showForm && (
        <div className="card" style={{ marginBottom: '1.5rem' }}>
          <FacturaForm
            motos={motos}
            workshops={workshops}
            selectedMotoId={selectedMoto}
            onSave={handleSaveInvoice}
            onCancel={() => {
              setShowForm(false)
              setEditingInvoice(null)
            }}
            initialData={editingInvoice || {}}
          />
        </div>
      )}

      <div className="facturas-layout">
        <FacturaList
          invoices={invoices}
          selectedInvoice={selectedInvoice}
          onView={openInvoice}
          onEdit={handleEditInvoice}
          onDelete={(id) => setShowDeleteConfirm(invoices.find(i => i.id === id))}
          motos={motos}
          workshops={workshops}
        />

        <FacturaViewerModal
          selectedInvoice={selectedInvoice}
          onClose={() => setSelectedInvoice(null)}
        />
      </div>

      <Modal
        isOpen={!!showDeleteConfirm}
        onClose={() => setShowDeleteConfirm(null)}
        title="Eliminar factura"
        size="sm"
      >
        <p>¿Estás seguro de eliminar <strong>{showDeleteConfirm?.fileName}</strong>?</p>
        <div className="modal-footer">
          <button className="btn btn-outline" onClick={() => setShowDeleteConfirm(null)}>
            Cancelar
          </button>
          <button className="btn btn-danger" onClick={() => handleDeleteInvoice(showDeleteConfirm.id)}>
            Eliminar
          </button>
        </div>
      </Modal>
    </div>
  )
}

export default Facturas