import React, { useState, useEffect, useCallback } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ImageUpload } from '../upload/ImageUpload'
import { useGPX } from '../../context/GPXContext'
import { useDatabase } from '../../hooks/useDatabase'
import { Modal, SectionHeader, BlobImage } from '../shared'
import { SettingsIcon } from '../shared/Icons'
import { formatFileSize, formatDateTime, getFileIcon, formatMotoName } from '../../utils/formatters'

import { Mantenimiento } from './Mantenimiento'
import Documentacion from './Documentacion'
import { MotoDashboard } from './MotoDashboard'
import { Facturas } from './Facturas'
import Manuales from './manuales/Manuales'
import { TrashIcon, UploadIcon, FileTextIcon, PlusIcon, HomeIcon, WrenchIcon, FolderIcon, ShieldIcon, BookIcon } from '../shared/Icons'

export const Moto = () => {
  const { selectedMoto, saveSetting } = useGPX()
  const { getMotorcycles } = useDatabase()
  const navigate = useNavigate()
  const [motos, setMotos] = useState([])
  const [showInvoiceModal, setShowInvoiceModal] = useState(false)
  const [view, setView] = useState('dashboard')

  const loadMotos = useCallback(async () => {
    const data = await getMotorcycles()
    setMotos(data || [])
  }, [getMotorcycles])

  useEffect(() => {
    loadMotos()
    window.addEventListener('motoatlas:drive-synced', loadMotos)
    return () => window.removeEventListener('motoatlas:drive-synced', loadMotos)
  }, [loadMotos])

  // Auto-seleccionar la primera moto si no hay ninguna seleccionada
  useEffect(() => {
    if (motos.length > 0 && !selectedMoto) {
      saveSetting('selectedMoto', motos[0].id)
    }
  }, [motos, selectedMoto, saveSetting])

  const activeMoto = motos.find(m => String(m.id) === String(selectedMoto))

  const tabs = [
    { id: 'dashboard', label: 'Resumen', icon: HomeIcon },
    { id: 'facturas', label: 'Facturas', icon: FileTextIcon },
    { id: 'mantenimiento', label: 'Mantenimiento', icon: WrenchIcon },
    { id: 'documentacion', label: 'Documentación', icon: ShieldIcon },
    { id: 'manuales', label: 'Manuales', icon: BookIcon },
  ]

  return (
    <div>
      <header className="moto-header" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '1rem', marginBottom: '1.5rem' }}>
        <h1 className="moto-title" style={{ fontSize: '2rem', fontWeight: 700, margin: 0 }}>Mi Garaje</h1>
        {motos.length > 0 && (
          <select 
            className="moto-selector"
            value={selectedMoto || ''}
            onChange={(e) => saveSetting('selectedMoto', e.target.value)}
            style={{ 
              backgroundColor: 'var(--color-card, #181a20)',
              color: 'var(--color-primary)',
              border: '1px solid var(--color-card-border)',
              borderRadius: '10px',
              padding: '0.5rem 0.9rem',
              fontWeight: 600,
              cursor: 'pointer',
              maxWidth: '100%',
              flexShrink: 0
            }}
          >
            {motos.map(m => (
              <option key={m.id} value={m.id}>{formatMotoName(m)}</option>
            ))}
          </select>
        )}
      </header>

      {motos.length === 0 && (
        <div className="moto-empty-state" role="alert">
          <div className="empty-state-content">
            <SettingsIcon size={48} className="empty-state-icon" style={{ display: 'block', margin: '0 auto 1rem' }} />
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

      {motos.length > 0 && (
        <>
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

          {view === 'dashboard' && <MotoDashboard selectedMoto={selectedMoto} />}
          {view === 'mantenimiento' && <Mantenimiento motos={motos} selectedMoto={activeMoto} />}
          {view === 'documentacion' && <Documentacion motos={motos} selectedMoto={activeMoto} />}
          {view === 'manuales' && <Manuales motos={motos} selectedMoto={activeMoto} />}
          {view === 'facturas' && <Facturas motos={motos} selectedMoto={activeMoto} />}
        </>
      )}
    </div>
  )
}

export default Moto
