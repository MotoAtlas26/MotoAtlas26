import React, { useState, useRef, useEffect, useCallback } from 'react'
import Tesseract from 'tesseract.js'

export const InvoiceRegionSelector = ({ file, onFieldExtracted }) => {
  const [canvasRef, setCanvasRef] = useState(null)
  const [isDrawing, setIsDrawing] = useState(false)
  const [startPos, setStartPos] = useState({ x: 0, y: 0 })
  const [currentRect, setCurrentRect] = useState(null)
  const [selectedField, setSelectedField] = useState(null)
  const [isProcessing, setIsProcessing] = useState(false)

  const fields = [
    { id: 'date', label: 'Fecha' },
    { id: 'invoiceNumber', label: 'Nº Factura' },
    { id: 'odometerKm', label: 'Kilómetros' },
    { id: 'totalAmount', label: 'Total' },
    { id: 'workshop', label: 'Taller' }
  ]

  const canvasContainerRef = useRef(null)

  // Render file to canvas (simplified for demo: assumes image or first page of PDF)
  useEffect(() => {
    if (!file || !canvasContainerRef.current) return
    
    const canvas = document.createElement('canvas')
    const ctx = canvas.getContext('2d')
    const img = new Image()
    
    img.onload = () => {
      canvas.width = img.width
      canvas.height = img.height
      ctx.drawImage(img, 0, 0)
      canvasContainerRef.current.innerHTML = ''
      canvasContainerRef.current.appendChild(canvas)
      setCanvasRef(canvas)
    }
    img.src = URL.createObjectURL(file)
  }, [file])

  const getMousePos = (e) => {
    const rect = canvasRef.getBoundingClientRect()
    const scaleX = canvasRef.width / rect.width
    const scaleY = canvasRef.height / rect.height
    return {
      x: (e.clientX - rect.left) * scaleX,
      y: (e.clientY - rect.top) * scaleY
    }
  }

  const handleMouseDown = (e) => {
    if (!selectedField) return
    setIsDrawing(true)
    setStartPos(getMousePos(e))
  }

  const handleMouseMove = (e) => {
    if (!isDrawing) return
    const pos = getMousePos(e)
    setCurrentRect({
      x: Math.min(startPos.x, pos.x),
      y: Math.min(startPos.y, pos.y),
      w: Math.abs(startPos.x - pos.x),
      h: Math.abs(startPos.y - pos.y)
    })
  }

  const handleMouseUp = async () => {
    if (!isDrawing || !currentRect) return
    setIsDrawing(false)
    
    // Crop and OCR
    setIsProcessing(true)
    const cropCanvas = document.createElement('canvas')
    cropCanvas.width = currentRect.w
    cropCanvas.height = currentRect.h
    cropCanvas.getContext('2d').drawImage(
      canvasRef,
      currentRect.x, currentRect.y, currentRect.w, currentRect.h,
      0, 0, currentRect.w, currentRect.h
    )

    try {
      const result = await Tesseract.recognize(cropCanvas.toDataURL(), 'spa')
      onFieldExtracted(selectedField, result.data.text.trim())
    } catch (err) {
      console.error('OCR Error:', err)
    } finally {
      setIsProcessing(false)
      setCurrentRect(null)
    }
  }

  return (
    <div className="region-selector" style={{ marginTop: '1rem' }}>
      <div className="field-buttons" style={{ display: 'flex', gap: '0.5rem', marginBottom: '0.5rem' }}>
        {fields.map(f => (
          <button 
            key={f.id} 
            className={`btn ${selectedField === f.id ? 'btn-primary' : 'btn-secondary'}`}
            onClick={() => setSelectedField(f.id)}
            style={{ fontSize: '0.8rem', padding: '0.25rem 0.5rem' }}
          >
            {f.label}
          </button>
        ))}
      </div>
      
      <div 
        ref={canvasContainerRef}
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        style={{ 
          position: 'relative', 
          cursor: selectedField ? 'crosshair' : 'default',
          border: '1px solid #ccc'
        }}
      />
      {isProcessing && <p>Procesando...</p>}
    </div>
  )
}
