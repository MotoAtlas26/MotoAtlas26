import React, { useState, useEffect, useCallback } from 'react'
import { useGPX } from '../../../context/GPXContext'
import { useDatabase } from '../../../hooks/useDatabase'
import { Modal, SectionHeader } from '../../shared'
import { useNavigate } from 'react-router-dom'
import { SettingsIcon } from '../../shared/Icons'
import { FacturaForm } from './FacturaForm'
import { FacturaList } from './FacturaList'
import { FacturaViewerModal } from './FacturaViewerModal'

export const Facturas = ({ motos: propsMotos, selectedMoto: propsMoto }) => {
  const { selectedMoto: contextMoto } = useGPX()
  const selectedMoto = propsMoto?.id || contextMoto
  const navigate = useNavigate()
  const {
    saveInvoice,
    getInvoicesByMoto,
    getAllMotorcycles,
    getAllWorkshops,
    deleteInvoice
  } = useDatabase()
  
  const [invoices, setInvoices] = useState([])
  const [selectedInvoice, setSelectedInvoice] = useState(null)
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(null)
  const [openInvoiceForm, setOpenInvoiceForm] = useState(false)
  const [motos, setMotos] = useState(propsMotos || [])
  const [workshops, setWorkshops] = useState([])

  const loadMotos = useCallback(async () => {
    const motosData = await getAllMotorcycles()
    setMotos(motosData || [])
  }, [getAllMotorcycles])

  useEffect(() => {
    if (!propsMotos) loadMotos()
  }, [propsMotos, loadMotos])

  const loadWorkshops = useCallback(async () => {
    const workshopsData = await getAllWorkshops()
    setWorkshops(workshopsData || [])
    return workshopsData
  }, [getAllWorkshops])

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
    if (motos.length === 0 && openInvoiceForm) {
      setOpenInvoiceForm(false)
      setSelectedInvoice(null)
    }
  }, [motos.length, openInvoiceForm])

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

  const openInvoiceFormModal = useCallback(async (invoiceToEdit = null) => {
    try {
      await loadMotos()
      await loadWorkshops()
      if (invoiceToEdit) {
        setSelectedInvoice(invoiceToEdit)
      } else {
        setSelectedInvoice(null)
      }
      setOpenInvoiceForm(true)
    } catch (error) {
      console.error('Error cargando datos del formulario:', error)
    }
  }, [loadMotos, loadWorkshops])

  const handleSaveInvoice = useCallback(async (invoiceData) => {
    try {
      await saveInvoice(invoiceData)
      loadInvoices()
      setOpenInvoiceForm(false)
      setSelectedInvoice(null)
    } catch (error) {
      console.error('Error guardando factura:', error)
      alert('Error al guardar la factura: ' + error.message)
    }
  }, [loadInvoices, saveInvoice])

  const handleEditInvoice = useCallback(async (invoice) => {
    openInvoiceFormModal(invoice)
  }, [openInvoiceFormModal])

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
    <>
      <SectionHeader
        title="Facturas"
        subtitle="Gestión de facturas y documentación"
        actions={
          motos.length > 0 && !openInvoiceForm && (
            <button
              className="btn btn-primary"
              onClick={() => openInvoiceFormModal()}
            >
              + Subir Factura
            </button>
          )
        }
      />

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
        isOpen={openInvoiceForm}
        onClose={() => {
          setOpenInvoiceForm(false)
          setSelectedInvoice(null)
        }}
        title={selectedInvoice ? 'Editar Factura' : 'Subir y Registrar Factura'}
        size="lg"
      >
        <FacturaForm
          open={openInvoiceForm}
          setOpen={setOpenInvoiceForm}
          motos={motos}
          workshops={workshops}
          selectedMotoId={selectedMoto}
          onSave={handleSaveInvoice}
          onCancel={() => {
            setOpenInvoiceForm(false)
            setSelectedInvoice(null)
          }}
          initialData={selectedInvoice || {}}
        />
      </Modal>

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
    </>
  )
}

export default Facturas