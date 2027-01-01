import React, { useState, useEffect, useCallback, useMemo } from 'react'
import { useDatabase } from '../../../hooks/useDatabase'
import { useGPX } from '../../../context/GPXContext'
import { Modal, SectionHeader } from '../../shared'
import { formatDate, formatFileSize } from '../../../utils/formatters'
import { SettingsIcon, TrashIcon, EditIcon, EyeIcon, DownloadIcon, CalendarIcon, PhoneIcon, ShieldIcon, FileIcon, UploadIcon } from '../../shared/Icons'
import { DocumentacionForm } from './DocumentacionForm'
import { DocumentacionViewer } from './DocumentacionViewer'
import { DocumentacionList } from './DocumentacionList'
import { useNavigate } from 'react-router-dom'
import { sortAlphabetically, getOptionLabel, sortOptionsAlphabetically } from '../../../utils/sort'
import { formatMotoName } from '../../../utils/formatters'

const getDaysUntil = (dateStr) => {
  if (!dateStr) return null
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  const target = new Date(dateStr)
  target.setHours(0, 0, 0, 0)
  const diff = Math.ceil((target - today) / (1000 * 60 * 60 * 24))
  return diff
}

const getExpirationStatus = (days) => {
  if (days === null) return { label: 'Sin fecha', color: 'var(--color-text-secondary)', bg: 'var(--color-secondary-light)' }
  if (days < 0) return { label: 'Caducado (' + Math.abs(days) + ' días)', color: '#ffffff', bg: 'var(--color-error)' }
  if (days <= 30) return { label: days + ' días', color: '#111318', bg: 'var(--color-primary)' }
  return { label: days + ' días', color: '#ffffff', bg: 'var(--color-secondary)', border: '1px solid var(--color-secondary)' }
}

const AlertCard = ({ icon, title, children, variant = 'primary' }) => {
  const borderColor = variant === 'primary' ? 'var(--color-primary)' : 'var(--color-secondary)'
  return (
    <div style={{
      background: 'var(--color-card)',
      border: '1px solid var(--color-card-border)',
      borderRadius: 'var(--radius-card)',
      padding: 'var(--space-4)',
      display: 'flex',
      alignItems: 'center',
      gap: 'var(--space-3)',
      borderLeft: '4px solid ' + borderColor
    }}>
      <span style={{ fontSize: '1.5rem' }}>{icon}</span>
      <div style={{ flex: 1 }}>
        <div style={{ fontWeight: 600, color: 'var(--color-text-primary)' }}>{title}</div>
        {children}
      </div>
    </div>
  )
}

const ExpirationBadge = ({ label, days }) => {
  const { color, bg } = getExpirationStatus(days)
  return (
    <span style={{
      display: 'inline-flex',
      alignItems: 'center',
      gap: 'var(--space-1)',
      padding: 'var(--space-1) var(--space-2)',
      borderRadius: '8px',
      fontSize: '0.8rem',
      fontWeight: 600,
      whiteSpace: 'nowrap',
      background: bg,
      color: color,
      border: '1px solid'
    }}>
      {label}
    </span>
  )
}

export const Documentacion = () => {
  const { selectedMoto } = useGPX()
  const navigate = useNavigate()
  const {
    saveMotoDocument,
    getMotoDocumentsByMoto,
    getAllMotoDocuments,
    updateMotoDocument,
    deleteMotoDocument,
    getAllDocumentTypes,
    getMotorcycles,
    getAllMotorcyclesSorted
  } = useDatabase()
  const [documents, setDocuments] = useState([])
  const [documentTypes, setDocumentTypes] = useState([])
  const [loadingDocTypes, setLoadingDocTypes] = useState(true)
  const [motos, setMotos] = useState([])
  const [filterMotoId, setFilterMotoId] = useState('all')
  const [filterType, setFilterType] = useState('')
  const [showForm, setShowForm] = useState(false)
  const [editingDoc, setEditingDoc] = useState(null)
  const [viewerDoc, setViewerDoc] = useState(null)
  const [viewerUrl, setViewerUrl] = useState(null)

  useEffect(() => {
    if (viewerDoc && viewerDoc.fileDataUrl) {
      let blob
      if (viewerDoc.fileDataUrl.startsWith('data:')) {
        const byteString = atob(viewerDoc.fileDataUrl.split(',')[1])
        const mimeString = viewerDoc.fileDataUrl.split(',')[0].split(':')[1].split(';')[0]
        const ab = new ArrayBuffer(byteString.length)
        const ia = new Uint8Array(ab)
        for (let i = 0; i < byteString.length; i++) {
          ia[i] = byteString.charCodeAt(i)
        }
        blob = new Blob([ab], { type: mimeString })
      } else {
        // Assume it's already a Blob or handle as needed
        blob = viewerDoc.fileDataUrl
      }
      const url = URL.createObjectURL(blob)
      setViewerUrl(url)
      return () => URL.revokeObjectURL(url)
    } else {
      setViewerUrl(null)
    }
  }, [viewerDoc])

  const [formData, setFormData] = useState({
    motoId: selectedMoto || '',
    docType: 'itv',
    title: '',
    expirationDate: '',
    policyNumber: '',
    assistancePhone: '',
    insurerName: '',
    notes: '',
    file: null
  })
  const [saving, setSaving] = useState(false)

  // Load motos from garage (sorted alphabetically by visible text)
  const loadMotos = useCallback(async () => {
    const motosData = await getAllMotorcyclesSorted()
    setMotos(motosData || [])
    return motosData
  }, [getAllMotorcyclesSorted])

  // Load documents
  const loadDocuments = useCallback(async () => {
    let docs = []
    if (filterMotoId && filterMotoId !== 'all') {
      docs = await getMotoDocumentsByMoto(filterMotoId)
    } else {
      docs = await getAllMotoDocuments()
    }
    if (filterType) {
      docs = docs.filter(d => d.docType === filterType)
    }
    setDocuments(docs)
  }, [filterMotoId, filterType, getMotoDocumentsByMoto, getAllMotoDocuments])

  useEffect(() => {
    loadMotos()
    loadDocuments()
  }, [loadMotos, loadDocuments])

  // Load document types from database
  useEffect(() => {
    const loadDocTypes = async () => {
      try {
        const types = await getAllDocumentTypes()
        setDocumentTypes(types)
        if (types.length > 0 && !types.find(t => t.code === formData.docType)) {
          setFormData(prev => ({ ...prev, docType: types[0].code }))
        }
      } catch (err) {
        console.error('Error loading document types:', err)
      } finally {
        setLoadingDocTypes(false)
      }
    }
    loadDocTypes()
  }, [getAllDocumentTypes, formData.docType])

  // Priority order for document types
  const documentPriority = {
    'itv': 1,
    'insurance': 2,
  }

  // Sort documents by priority then alphabetically by title in Spanish
  const sortedDocuments = useMemo(() => {
    const docs = [...documents]

    const getPriority = (doc) => {
      const code = doc.docType
      if (code === 'itv') return 1
      if (code === 'insurance') return 2
      return 3 // Resto de tipos
    }

    return docs.sort((a, b) => {
      const priorityA = getPriority(a)
      const priorityB = getPriority(b)

      if (priorityA !== priorityB) {
        return priorityA - priorityB
      }

      // Same priority: sort alphabetically by title in Spanish
      const titleA = a.title || ''
      const titleB = b.title || ''
      return String(getOptionLabel(titleA)).localeCompare(String(getOptionLabel(titleB)), 'es', { sensitivity: 'base' })
    })
  }, [documents])

  // Sorted document types alphabetically in Spanish
  const sortedDocumentTypes = useMemo(() => {
   return [...documentTypes].sort((a, b) => String(getOptionLabel(a.name)).localeCompare(String(getOptionLabel(b.name)), 'es', { sensitivity: 'base' }))
  }, [documentTypes])

  // Filtered documents based on moto filter
  const filteredDocuments = useMemo(() => {
    let docs = documents
    if (filterMotoId && filterMotoId !== 'all') {
      docs = docs.filter(d => String(d.motoId) === String(filterMotoId))
    }
    if (filterType) {
      docs = docs.filter(d => d.docType === filterType)
    }
    return docs
  }, [documents, filterMotoId, filterType])

  // Find insurance doc for roadside assistance card (from filtered documents)
  const filteredInsuranceDoc = useMemo(() => filteredDocuments.find(d => d.docType === 'insurance' && d.assistancePhone), [filteredDocuments])
  // Find ITV doc for expiration card (from filtered documents)
  const filteredItvDoc = useMemo(() => filteredDocuments.find(d => d.docType === 'itv' && d.expirationDate), [filteredDocuments])
  // Find insurance expiration doc (from filtered documents)
  const filteredInsuranceExpirationDoc = useMemo(() => filteredDocuments.find(d => d.docType === 'insurance' && d.expirationDate), [filteredDocuments])

  // Cerrar formulario si no hay motos y se estaba editando/creando
  useEffect(() => {
    if (motos.length === 0 && showForm) {
      setShowForm(false)
      setEditingDoc(null)
    }
  }, [motos.length, showForm])

  const handleSubmit = async (e) => {
    e.preventDefault()
    setSaving(true)
    try {
      let fileData = null
      let fileName = ''
      let fileMimeType = ''
      if (formData.file) {
        fileName = formData.file.name
        fileMimeType = formData.file.type
        fileData = formData.file
      } else {
        fileData = editingDoc?.fileDataUrl || null
        fileName = editingDoc?.fileName || ''
        fileMimeType = editingDoc?.fileMimeType || ''
      }

      const selectedDocType = documentTypes.find(t => t.code === formData.docType)

      const docData = {
        motoId: formData.motoId,
        docType: formData.docType,
        title: formData.title,
        expirationDate: selectedDocType?.hasExpiration ? (formData.expirationDate || null) : null,
        policyNumber: selectedDocType?.isInsurance ? (formData.policyNumber || null) : null,
        assistancePhone: selectedDocType?.isInsurance ? (formData.assistancePhone || null) : null,
        insurerName: selectedDocType?.isInsurance ? (formData.insurerName || null) : null,
        notes: formData.notes || null,
        fileName: fileName,
        fileMimeType: fileMimeType,
        fileDataUrl: fileData
      }

      if (editingDoc) {
        await updateMotoDocument(editingDoc.id, docData)
      } else {
        await saveMotoDocument(docData)
      }
      resetForm()
      setShowForm(false)
      setEditingDoc(null)
      loadDocuments()
    } catch (err) {
      console.error('Error guardando documento:', err)
      alert('Error al guardar el documento: ' + err.message)
    }
  }

  const resetForm = () => {
    setFormData({
      motoId: selectedMoto || '',
      docType: 'itv',
      title: '',
      expirationDate: '',
      policyNumber: '',
      assistancePhone: '',
      insurerName: '',
      notes: '',
      file: null
    })
    setSaving(false)
  }

  const handleView = (doc) => {
    setViewerDoc(doc)
  }

  const handleEdit = (doc) => {
    setEditingDoc(doc)
    setFormData({
      motoId: doc.motoId,
      docType: doc.docType,
      title: doc.title,
      expirationDate: doc.expirationDate || '',
      policyNumber: doc.policyNumber || '',
      assistancePhone: doc.assistancePhone || '',
      insurerName: doc.insurerName || '',
      notes: doc.notes || '',
      file: null
    })
    setShowForm(true)
  }

  const handleDelete = async (doc) => {
    if (confirm('¿Estás seguro de eliminar este documento?')) {
      try {
        await deleteMotoDocument(doc)
        loadDocuments()
      } catch (err) {
        console.error('Error eliminando documento:', err)
        alert('Error al eliminar el documento: ' + err.message)
      }
    }
  }

  const closeViewer = () => {
    setViewerDoc(null)
  }

  const downloadFile = (doc) => {
    // Trigger download
    let blob
    if (doc.fileDataUrl && doc.fileDataUrl.startsWith('data:')) {
      const byteString = atob(doc.fileDataUrl.split(',')[1])
      const mimeString = doc.fileDataUrl.split(',')[0].split(':')[1].split(';')[0]
      const ab = new ArrayBuffer(byteString.length)
      const ia = new Uint8Array(ab)
      for (let i = 0; i < byteString.length; i++) {
        ia[i] = byteString.charCodeAt(i)
      }
      blob = new Blob([ab], { type: mimeString })
    } else {
      blob = doc.fileDataUrl
    }
    
    if (blob) {
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = doc.fileName || 'documento'
      a.click()
      URL.revokeObjectURL(url)
    }
  }

  // Compute sorted motos for filter dropdown (alphabetically by visible text in Spanish)
  const sortedMotos = useMemo(() => {
   return [...motos].sort((a, b) => String(getOptionLabel(a)).localeCompare(String(getOptionLabel(b)), 'es', { sensitivity: 'base' }))
  }, [motos])

  return (
    <>
      <SectionHeader
        title="Documentos"
        subtitle="Gestión de documentación de motos"
        actions={
          motos.length > 0 && !showForm && (
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => {
                resetForm()
                setShowForm(true)
              }}
            >
              <UploadIcon size={18} style={{ marginRight: 'var(--space-1)' }} /> Añadir Documento
            </button>
          )
        }
      />

      {/* Add/Edit Form Card - Inline below header */}
      {showForm && (
        <div className="card" style={{ marginBottom: '1.5rem' }}>
          <DocumentacionForm
            formData={formData}
            setFormData={setFormData}
            documentTypes={documentTypes}
            motos={motos}
            editingDoc={editingDoc}
            saving={saving}
            onSubmit={handleSubmit}
            onCancel={resetForm}
            onClose={() => {
              setShowForm(false)
              setEditingDoc(null)
            }}
          />
        </div>
      )}

      {/* Filters */}
      <div style={{
        background: 'var(--color-card)',
        border: '1px solid var(--color-card-border)',
        borderRadius: 'var(--radius-card)',
        padding: 'var(--space-3)',
        marginBottom: 'var(--space-4)',
        display: 'flex',
        flexWrap: 'wrap',
        gap: 'var(--space-3)',
        alignItems: 'center'
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)' }}>
          <label style={{ fontSize: '0.85rem', color: 'var(--color-text-secondary)' }}>Moto:</label>
          <select
            value={filterMotoId}
            onChange={e => setFilterMotoId(e.target.value)}
            className="form-select"
            style={{ width: 'auto', maxWidth: '100%', paddingRight: '2.5rem' }}
          >
            <option value="all">Todas las motos</option>
            {sortedMotos.map(m => <option key={m.id} value={m.id}>{formatMotoName(m)}</option>)}
          </select>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)' }}>
          <label style={{ fontSize: '0.85rem', color: 'var(--color-text-secondary)' }}>Tipo:</label>
          <select
            value={filterType}
            onChange={e => setFilterType(e.target.value)}
            className="form-select"
            style={{ width: 'auto', maxWidth: '100%', paddingRight: '2.5rem' }}
          >
            <option value="">Todos los tipos</option>
            {sortedDocumentTypes.map(t => <option key={t.code} value={t.code}>{t.name}</option>)}
          </select>
        </div>
      </div>

      {/* Quick Access Cards - Conditional on moto filter, hidden when "Todas las motos" */}
      {filterMotoId !== 'all' && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: 'var(--space-3)', marginBottom: 'var(--space-4)' }}>
          {/* Roadside Assistance - filtered by moto */}
          {filteredInsuranceDoc && (
            <AlertCard icon="📞" title="Asistencia en Carretera" variant="primary">
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 'var(--space-2)', alignItems: 'center', marginTop: 'var(--space-2)' }}>
                <a href={`tel:${filteredInsuranceDoc.assistancePhone}`} className="btn btn-primary" style={{ marginTop: 'var(--space-1)' }}>
                  <PhoneIcon size={16} style={{ marginRight: 'var(--space-1)' }} /> Llamar Asistencia
                </a>
              </div>
            </AlertCard>
          )}
          {/* Expiration Traffic Lights - filtered by moto */}
          <AlertCard icon="⏰" title="Próximos Vencimientos" variant="secondary">
            <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-2)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)' }}>
                  <CalendarIcon size={16} style={{ color: 'var(--color-primary)' }} />
                  <span>Próxima ITV</span>
                </span>
                {filteredItvDoc ? (
                  <ExpirationBadge 
                    label={getExpirationStatus(getDaysUntil(filteredItvDoc.expirationDate)).label + " (" + formatDate(filteredItvDoc.expirationDate) + ")"} 
                    days={getDaysUntil(filteredItvDoc.expirationDate)} 
                  />
                ) : (
                  <span style={{ color: 'var(--color-text-secondary)', fontSize: '0.85rem' }}>No registrada</span>
                )}
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)' }}>
                  <CalendarIcon size={16} style={{ color: 'var(--color-primary)' }} />
                  <span>Renovación Seguro</span>
                </span>
                {filteredInsuranceExpirationDoc ? (
                  <ExpirationBadge
                    label={getExpirationStatus(getDaysUntil(filteredInsuranceExpirationDoc.expirationDate)).label + " (" + formatDate(filteredInsuranceExpirationDoc.expirationDate) + ")"} 
                    days={getDaysUntil(filteredInsuranceExpirationDoc.expirationDate)} 
                  />
                ) : (
                  <span style={{ color: 'var(--color-text-secondary)', fontSize: '0.85rem' }}>No registrada</span>
                )}
              </div>
            </div>
          </AlertCard>
        </div>
      )}

      {/* Document Viewer Modal */}
      <Modal isOpen={!!viewerDoc} onClose={closeViewer} title={viewerDoc?.title || 'Ver Documento'} size="xl">
        <DocumentacionViewer
          viewerDoc={viewerDoc}
          viewerUrl={viewerUrl}
          documentTypes={documentTypes}
          motos={motos}
          onClose={closeViewer}
          onDownload={downloadFile}
          onEdit={handleEdit}
          onDelete={handleDelete}
        />
      </Modal>

      {/* Documents List */}
      <div style={{ background: 'var(--color-card)', border: '1px solid var(--color-card-border)', borderRadius: 'var(--radius-card)', overflow: 'hidden' }}>
        <DocumentacionList
          documents={sortedDocuments}
          documentTypes={documentTypes}
          filterMotoId={filterMotoId}
          motos={motos}
          onView={handleView}
          onEdit={handleEdit}
          onDelete={handleDelete}
        />
      </div>
    </>
  )
}

export default Documentacion