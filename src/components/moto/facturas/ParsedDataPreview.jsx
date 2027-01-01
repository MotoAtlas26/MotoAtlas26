import React from 'react'

// Count detected fields (non-null values)
function countDetectedFields(parsedData) {
  const fields = ['date', 'invoiceNumber', 'odometerKm', 'workshopMatch', 'items', 'totalAmount', 'plate']
  if (!parsedData) return 0
  return fields.filter(field => parsedData[field] !== null && parsedData[field] !== undefined && parsedData[field] !== '').length
}

export const ParsedDataPreview = ({ parsedData }) => {
  if (!parsedData) return null

  const fieldsDetected = countDetectedFields(parsedData)

  return (
    <div className="parsed-preview">
      <h5>📋 Datos extraídos automáticamente — revisa antes de guardar</h5>
      <div className="parsed-row">
        <span>Fecha:</span>
        <span>{parsedData.date || 'No detectada'}</span>
      </div>
      <div className="parsed-row">
        <span>Nº Factura:</span>
        <span>{parsedData.invoiceNumber || 'No detectado'}</span>
      </div>
      <div className="parsed-row">
        <span>Kilometraje:</span>
        <span>{parsedData.odometerKm !== null ? parsedData.odometerKm + ' km' : 'No detectado'}</span>
      </div>
      <div className="parsed-row">
        <span>Taller:</span>
        <span>{parsedData.workshopMatch?.name || 'No detectado'}</span>
      </div>
      {parsedData.items && parsedData.items.length > 0 && (
        <div>
          <span>Líneas detectadas:</span>
          <span>{parsedData.items.length}</span>
        </div>
      )}
      <div className="parsed-row">
        <span>Total:</span>
        <span>{parsedData.totalAmount !== null ? parsedData.totalAmount + ' €' : 'No detectado'}</span>
      </div>
      {fieldsDetected > 0 && (
        <p className="small-text">Factura analizada · {fieldsDetected} campos detectados</p>
      )}
    </div>
  )
}

export default ParsedDataPreview