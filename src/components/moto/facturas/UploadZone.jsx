import React from 'react'
import { UploadIcon } from '../../shared/Icons'

export const UploadZone = ({ file, fileLoading, onFileChange, parsedData }) => {
  const fileInfo = file ? (
    <div className="file-info" style={{ marginTop: '0.5rem' }}>
      <span className="file-name" style={{ fontWeight: 500, marginRight: '0.5rem' }}>
        {file.name}
      </span>
      <span className="file-size" style={{ color: 'var(--color-text-secondary)' }}>
        {formatBytes(file.size)}
      </span>
    </div>
  ) : null
  const analysisInfo = fileLoading
    ? <p className="small-text">Analizando factura…</p>
    : file && parsedData && !fileLoading && (
        <p className="small-text">
          Factura analizada·{' '}
          {parsedData.fieldsDetected !== undefined
            ? `${parsedData.fieldsDetected} campos detectados`
            : 'Análisis completado'}
        </p>
      )

  return (
    <div className="upload-zone" onClick={e => e.target.querySelector('input')?.click()}>
      <UploadIcon size={48} className="zone-icon" />
      <h4>Arrastra y suelta tu factura aquí</h4>
      <p>Formatos: PDF (.pdf), Imágenes (.jpg, .png, .webp)</p>
      {fileInfo}
      {analysisInfo}
      <input
        type="file"
        accept=".pdf,.jpg,.jpeg,.png,.webp"
        onChange={onFileChange}
        style={{ display: 'none' }}
      />
    </div>
  )
}

// Helper to format file size
function formatBytes(bytes, decimals = 1) {
  if (+bytes === 0) return '0 Bytes'
  const k = 1024
  const dm = decimals < 0 ? 0 : decimals
  const sizes = ['Bytes', 'KB', 'MB', 'GB', 'TB']
  const i = Math.floor(Math.log(+bytes) / Math.log(k))
  return `${parseFloat((+bytes / Math.pow(k, i)).toFixed(dm))} ${sizes[i]}`
}

export default UploadZone