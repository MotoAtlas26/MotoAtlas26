import React, { useState, useEffect, useCallback } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ImageUpload } from '../upload/ImageUpload'
import { useGPX } from '../../context/GPXContext'
import { useDatabase } from '../../hooks/useDatabase'
import { Modal, SectionHeader, BlobImage } from '../shared'
import { SettingsIcon } from '../shared/Icons'
import { formatFileSize, formatDateTime, getFileIcon } from '../../utils/formatters'
import { getMotoModel, getMotoModelsArray } from '../../constants/motoModels'
import { Mantenimiento } from './Mantenimiento'
import Documentacion from './Documentacion'
import { MotoDashboard } from './MotoDashboard'
import { Facturas } from './Facturas'
import Manuales from './manuales/Manuales'
import { TrashIcon, UploadIcon, FileTextIcon, PlusIcon, HomeIcon, WrenchIcon, FolderIcon, ShieldIcon, BookIcon } from '../shared/Icons'

export const Moto = () => {
  const { selectedMoto, dbReady } = useGPX()
  const { getMotorcycles } = useDatabase()
  const navigate = useNavigate()
  const [motos, setMotos] = useState([])
  const [showInvoiceModal, setShowInvoiceModal] = useState(false)
  const [selectedMotoId, setSelectedMotoId] = useState(selectedMoto)
  const [view, setView] = useState('dashboard')

  // Cargar motos del garaje
  const loadMotos = useCallback(async () => {
    if (dbReady) {
      const data = await getMotorcycles()
      setMotos(data || [])
    }
  }, [dbReady, getMotorcycles])

  useEffect(() => {
    loadMotos()
    window.addEventListener('motoatlas:drive-synced', loadMotos)
    return () => window.removeEventListener('motoatlas:drive-synced', loadMotos)
  }, [loadMotos])

  // Limpiar selectedMoto obsoleto si no hay motos
  useEffect(() => {
    if (motos.length === 0 && selectedMoto) {
      localStorage.removeItem('selectedMoto')
    }
  }, [motos.length, selectedMoto])

  const moto = getMotoModel(selectedMoto)
  const motosArray = getMotoModelsArray()

  // Verificar si la moto seleccionada existe realmente en el garaje
  const selectedMotoInGarage = motos.find(m => m.id === selectedMoto)
  const effectiveMoto = selectedMotoInGarage ? getMotoModel(selectedMotoInGarage.id) : null

  const tabs = [
    { id: 'dashboard', label: 'Resumen', icon: HomeIcon },
    { id: 'facturas', label: 'Facturas', icon: FileTextIcon },
    { id: 'mantenimiento', label: 'Mantenimiento', icon: WrenchIcon },
    { id: 'documentacion', label: 'Documentación', icon: ShieldIcon },
    { id: 'manuales', label: 'Manuales', icon: BookIcon },
  ]

  return (
    <div>
      {/* Cabecera superior moderna */}
      <header className="moto-header">
        <div className="moto-header-left">
          {effectiveMoto ? (
            <>
              <h1 className="moto-title">{effectiveMoto.name}</h1>
              <span className="moto-subtitle">Panel de Control Moto</span>
            </>
          ) : (
            <>
              <h1 className="moto-title">Sin moto seleccionada</h1>
              <span className="moto-subtitle">Mi Garaje</span>
            </>
          )}
        </div>
      </header>

      {/* Aviso cuando no hay motos registradas */}
      {!effectiveMoto && motos.length === 0 && (
        <div className="moto-empty-state" role="alert">
          <div className="empty-state-content">
            <SettingsIcon size={48} className="empty-state-icon" />
            <h2>No hay motos en el garaje</h2>
            <p>Registra tu primera moto en <strong>Configuración → Listados</strong> para acceder a todas las funcionalidades.</p>
            <button 
              type="button"
              className="btn btn-primary"
              onClick={() => navigate('/settings?tab=listados&list=motos')}
            >
              <SettingsIcon size={18} /> Ir al Garaje
            </button>
          </div>
        </div>
      )}

      {/* Barra de pestañas segmentada moderna */}
      <nav className="moto-segmented-tabs" role="tablist" aria-label="Secciones de la moto">
        {tabs.map((tab) => {
          const Icon = tab.icon
          const isActive = view === tab.id
          return (
            <button
              key={tab.id}
              role="tab"
              aria-selected={isActive}
              aria-controls={`panel-${tab.id}`}
              id={`tab-${tab.id}`}
              className={`moto-tab ${isActive ? 'active' : ''}`}
              onClick={() => setView(tab.id)}
            >
              <Icon size={18} />
              <span>{tab.label}</span>
            </button>
          )
        })}
      </nav>

      {/* Dashboard Técnico Real */}
      {view === 'dashboard' && (
        <MotoDashboard selectedMoto={selectedMoto} />
      )}

      {/* Vista de Mantenimiento */}
      {view === 'mantenimiento' && (
        <div id="panel-mantenimiento" role="tabpanel" aria-labelledby="tab-mantenimiento">
          <Mantenimiento />
        </div>
      )}

      {/* Vista de Documentación (Guantera Digital) */}
      {view === 'documentacion' && (
        <div id="panel-documentacion" role="tabpanel" aria-labelledby="tab-documentacion">
          <Documentacion />
        </div>
      )}

      {/* Vista de Manuales */}
      {view === 'manuales' && (
        <div id="panel-manuales" role="tabpanel" aria-labelledby="tab-manuales">
          <Manuales selectedMoto={selectedMoto} />
        </div>
      )}

      {/* Vista de Facturas */}
      {view === 'facturas' && (
        <div id="panel-facturas" role="tabpanel" aria-labelledby="tab-facturas">
          <Facturas />
        </div>
      )}

      {/* Modal de Facturas */}
      <Modal
        isOpen={showInvoiceModal}
        onClose={() => setShowInvoiceModal(false)}
        title={effectiveMoto ? `Subir Facturas - ${effectiveMoto.name}` : 'Subir Facturas'}
        size="lg"
      >
        <ImageUpload 
          motoId={selectedMoto} 
          type="invoice" 
          onUploadComplete={() => setShowInvoiceModal(false)}
        />
      </Modal>
    </div>
  )
}

export default Moto