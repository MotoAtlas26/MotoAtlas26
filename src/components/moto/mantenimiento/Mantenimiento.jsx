/**
 * Mantenimiento - Orquestador principal del módulo de mantenimiento
 * Componente ligero que coordina Form y List
 */
import React, { useState, useEffect, useCallback, useMemo } from 'react'
import { useGPX } from '../../../context/GPXContext'
import { useDatabase } from '../../../hooks/useDatabase'
import { useNavigate } from 'react-router-dom'
import { SettingsIcon } from '../../shared/Icons'
import { SectionHeader } from '../../shared'
import { MantenimientoForm } from './MantenimientoForm'
import { MantenimientoList } from './MantenimientoList'
import { MAINTENANCE_CATEGORIES } from './MantenimientoConstants'

export const Mantenimiento = ({ selectedMoto: propsMoto }) => {
  const { selectedMoto: contextMoto } = useGPX()
  const selectedMoto = propsMoto?.id || contextMoto
  const navigate = useNavigate()
  const { 
    saveMaintenanceRecord, 
    getMaintenancesByMoto, 
    getAllTires, 
    deleteMaintenanceRecord,
    getMotorcycles
  } = useDatabase()
  
  const [motosList, setMotosList] = useState([])
  const [maintenances, setMaintenances] = useState([])
  const [showForm, setShowForm] = useState(false)
  const [editingId, setEditingId] = useState(null)
  const [copiedSetup, setCopiedSetup] = useState(null)
  const [tires, setTires] = useState([])
  const [filters, setFilters] = useState({ category: 'all', moto: 'all', workshop: 'all' })

  // Filtro de moto - ordenado alfabéticamente en español
  const sortedMotos = useMemo(() => {
    return [...motosList].sort((a, b) => {
      const nameA = [a.brand || a.marca || a.name || a.nombre, a.model || a.modelo].filter(Boolean).join(' ')
      const plateA = a.plate || a.matricula
      const labelA = plateA ? `${nameA} (${plateA})` : nameA
      const nameB = [b.brand || b.marca || b.name || b.nombre, b.model || b.modelo].filter(Boolean).join(' ')
      const plateB = b.plate || b.matricula
      const labelB = plateB ? `${nameB} (${plateB})` : nameB
      return labelA.localeCompare(labelB, 'es')
    })
  }, [motosList])

  // Cargar motos reales del garaje
  useEffect(() => {
    const loadMotos = async () => {
      const motosData = await getMotorcycles()
      setMotosList(motosData || [])
    }
    loadMotos()
  }, [getMotorcycles])

  // Escuchar cambios en la base de datos y sincronización de drive
  useEffect(() => {
    const handleDbChanged = async () => {
      const motosData = await getMotorcycles()
      setMotosList(motosData || [])
    }
    window.addEventListener('db:changed', handleDbChanged)
    window.addEventListener('motoatlas:drive-synced', handleDbChanged)
    return () => {
      window.removeEventListener('db:changed', handleDbChanged)
      window.removeEventListener('motoatlas:drive-synced', handleDbChanged)
    }
  }, [getMotorcycles])

  // Cargar historial
  const loadMaintenances = useCallback(async () => {
    if (!selectedMoto) return
    try {
      const data = await getMaintenancesByMoto(selectedMoto)
      setMaintenances(data)
    } catch (error) {
      console.error('Error cargando mantenimientos:', error)
    }
  }, [selectedMoto, getMaintenancesByMoto])

  // Cargar catálogo de neumáticos
  useEffect(() => {
    const loadTires = async () => {
      const allTires = await getAllTires()
      setTires(allTires)
    }
    loadTires()
  }, [getAllTires])

  useEffect(() => {
    loadMaintenances()
  }, [selectedMoto, loadMaintenances])

  // Cerrar formulario si no hay motos y se estaba editando/creando
  useEffect(() => {
    if (motosList.length === 0 && showForm) {
      setShowForm(false)
      setEditingId(null)
    }
  }, [motosList.length, showForm])

  // Guardar mantenimiento
  const handleSave = useCallback(async (formData) => {
    const maintenanceData = {
      id: editingId || undefined,
      motoId: formData.motoId,
      workshop: formData.workshop,
      date: formData.date,
      mileage: formData.mileage,
      type: formData.category,
      title: formData.title,
      cost: formData.cost,
      details: formData.description,
      suspensionSetup: formData.suspensionSetup || null,
      createdAt: new Date()
    }

    try {
      if (editingId) {
        await saveMaintenanceRecord(editingId, maintenanceData)
      } else {
        await saveMaintenanceRecord(maintenanceData)
      }

      // Reset form
      setShowForm(false)
      setEditingId(null)
      setCopiedSetup(null)
      loadMaintenances()
    } catch (error) {
      console.error('Error guardando mantenimiento:', error)
      alert('Error al guardar el mantenimiento: ' + error.message)
    }
  }, [editingId, saveMaintenanceRecord, loadMaintenances])

  // Copiar ajustes de un mantenimiento anterior
  const copySetup = useCallback((setup) => {
    setCopiedSetup(setup)
  }, [])

  // Editar mantenimiento
  const handleEdit = useCallback((maintenance) => {
    setEditingId(maintenance.id)
    setShowForm(true)
    // El formulario se rellenará via initialData prop
  }, [])

  // Eliminar mantenimiento
  const handleDelete = useCallback(async (id) => {
    await deleteMaintenanceRecord(id)
    loadMaintenances()
  }, [deleteMaintenanceRecord, loadMaintenances])

  // Cancelar formulario
  const handleCancel = useCallback(() => {
    setShowForm(false)
    setEditingId(null)
    setCopiedSetup(null)
  }, [])

  // Datos iniciales para el formulario (cuando se edita)
  const initialData = editingId 
    ? maintenances.find(m => m.id === editingId) 
    : null

  // Preparar datos para el formulario cuando se edita
  const formInitialData = initialData ? {
    motoId: initialData.motoId,
    workshop: initialData.workshop,
    category: initialData.category,
    date: initialData.date,
    mileage: initialData.mileage,
    title: initialData.title,
    description: initialData.details,
    cost: initialData.cost,
    suspensionSetup: initialData.suspensionSetup || {}
  } : null

  // Empty state when no motorcycles
  if (motosList.length === 0) {
    return (
      <div className="card" style={{ padding: '2rem', textAlign: 'center', background: 'rgba(251, 191, 36, 0.1)', borderColor: 'rgba(251, 191, 36, 0.3)' }}>
        <SettingsIcon size={48} style={{ color: 'var(--color-primary)', marginBottom: '1rem', display: 'block', margin: '0 auto 1rem' }} />
        <h3 style={{ margin: '0 0 0.5rem', color: 'var(--color-text-primary)' }}>No hay motos en el garaje</h3>
        <p style={{ margin: '0 0 1.5rem', color: 'var(--color-text-secondary)' }}>
          Registra primero una moto en <strong>Configuración → Listados</strong> para poder asociarle mantenimientos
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
      <SectionHeader
        title="Bitácora Técnica de Mantenimiento"
        subtitle="Registro de intervenciones y consumibles"
        actions={
          motosList.length > 0 && !showForm && (
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => {
                setEditingId(null)
                setShowForm(true)
              }}
            >
              + Registrar Mantenimiento
            </button>
          )
        }
      />

      {/* Formulario de Registro - Condicional */}
      {showForm && (
        <div className="card" style={{ marginBottom: '1.5rem' }}>
          <MantenimientoForm
            motos={motosList}
            workshops={['Mantenimiento propio (DIY)']}
            tires={tires}
            initialData={formInitialData}
            onSave={handleSave}
            onCancel={handleCancel}
          />
        </div>
      )}

      {/* Historial de Mantenimiento */}
      <MantenimientoList
        maintenances={maintenances}
        motos={motosList}
        onEdit={handleEdit}
        onDelete={handleDelete}
        onCopySetup={copySetup}
        filters={filters}
        onFilterChange={setFilters}
      />

      {/* Filtro de moto - ordenado alfabéticamente en español */}
      <div className="mt-3">
        <label htmlFor="filtro-moto" className="form-label small text-secondary mb-1">
          Filtro de moto
        </label>
        <select
          id="filtro-moto"
          className="form-select form-select-sm"
          value={filters.moto}
          onChange={(e) => setFilters({ ...filters, moto: e.target.value })}
        >
          <option value="all">Todas las motos</option>
          {sortedMotos.map((m) => {
            const name = [m.brand || m.marca || m.name || m.nombre, m.model || m.modelo].filter(Boolean).join(' ')
            const plate = m.plate || m.matricula
            const label = plate ? `${name} (${plate})` : name
            return (
              <option key={`${m.id}-${m.plate || m.matricula}`} value={m.id || m.matricula}>
                {label}
              </option>
            )
          })}
        </select>
      </div>

    </div>
  )
}

export default Mantenimiento