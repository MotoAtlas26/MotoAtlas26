import React, { useRef, useState } from 'react'
import { UploadIcon } from '../../shared/Icons'

export const UploadZone = ({ file, fileLoading, onFileChange, parsedData }) => {
  const inputRef = useRef(null)
  const [isDragging, setIsDragging] = useState(false)

  const handleClick = () => {
    inputRef.current?.click()
  }

  const handleDragOver = (e) => {
    e.preventDefault()
    e.stopPropagation()
    if (!isDragging) setIsDragging(true)
  }

  const handleDragLeave = (e) => {
    e.preventDefault()
    e.stopPropagation()
    setIsDragging(false)
  }

  const handleDrop = (e) => {
    e.preventDefault()
    e.stopPropagation()
    setIsDragging(false)
    const droppedFile = e.dataTransfer?.files?.[0]
    if (droppedFile && onFileChange) {
      onFileChange({ target: { files: [droppedFile] } })
    }
  }

  const fileInfo = file ? (
    <div className="file-info" style={{ marginTop: '0.5rem' }}>
      <span className="file-name" style={{ fontWeight: 500, marginRight: '0.5rem' }}>
        {file.name}
      </span>
      <span className="file-size" style={{ color: 'var(--color-text-secondary)' }}>
        ({formatBytes(file.size)})
      </span>
    </div>
  ) : null

  const analysisInfo = fileLoading
    ? <p className="small-text">Analizando factura…</p>
    : file && parsedData && !fileLoading && (
        <p className="small-text">
          Factura analizada · {parsedData.fieldsDetected !== undefined ? `${parsedData.fieldsDetected} campos detectados` : 'Análisis completado'}
        </p>
      )

  return (
    <div
      className={`upload-zone ${isDragging ? 'dragging' : ''}`}
      onClick={handleClick}
      onDragEnter={handleDragOver}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      style={{
        cursor: 'pointer',
        border: '1.5px dashed var(--color-primary, #d4a843)',
        borderRadius: '10px',
        padding: '1.25rem',
        textAlign: 'center',
        backgroundColor: isDragging ? 'rgba(212, 168, 67, 0.08)' : undefined
      }}
    >
      <UploadIcon size={48} className="zone-icon" />
      <h4>Arrastra y suelta tu factura aquí</h4>
      <p>Formatos: PDF (.pdf), Imágenes (.jpg, .png, .webp)</p>
      {fileInfo}
      {analysisInfo}
      <input
        ref={inputRef}
        type="file"
        accept=".pdf,.jpg,.jpeg,.png,.webp,application/pdf,image/*"
        onChange={onFileChange}
        onClick={(e) => e.stopPropagation()}
        style={{ display: 'none' }}
      />
    </div>
  )
}

function formatBytes(bytes, decimals = 1) {
  if (!bytes || +bytes === 0) return '0 Bytes'
  const k = 1024
  const dm = decimals < 0 ? 0 : decimals
  const sizes = ['Bytes', 'KB', 'MB', 'GB', 'TB']
  const i = Math.floor(Math.log(+bytes) / Math.log(k))
  return `${parseFloat((+bytes / Math.pow(k, i)).toFixed(dm))} ${sizes[i]}`
}

export default UploadZone
