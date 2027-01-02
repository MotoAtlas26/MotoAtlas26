import React, { useState, useRef, useEffect, useCallback } from 'react'
import Tesseract from 'tesseract.js'
import * as pdfjsLib from 'pdfjs-dist'

pdfjsLib.GlobalWorkerOptions.workerSrc = new URL('pdfjs-dist/build/pdf.worker.min.mjs', import.meta.url).toString()

export const InvoiceRegionSelector = ({ file, onFieldExtracted }) => {
  const [canvasRef, setCanvasRef] = useState(null)
  const [isDrawing, setIsDrawing] = useState(false)
  const [startPos, setStartPos] = useState({ x: 0, y: 0 })
  const [currentRect, setCurrentRect] = useState(null)
  const [selectedField, setSelectedField] = useState('date')
  const [isProcessing, setIsProcessing] = useState(false)
  const [pageNum, setPageNum] = useState(1)
  const [numPages, setNumPages] = useState(0)
  const [pdfDoc, setPdfDoc] = useState(null)

  const fields = [
    { id: 'date', label: 'Fecha' },
    { id: 'invoiceNumber', label: 'Nº Factura' },
    { id: 'odometerKm', label: 'Kilómetros' },
    { id: 'totalAmount', label: 'Total' },
    { id: 'workshop', label: 'Taller' }
  ]

  const canvasContainerRef = useRef(null)

  const renderPage = useCallback(async (doc, pageNumber) => {
    const page = await doc.getPage(pageNumber)
    const viewport = page.getViewport({ scale: 2 })
    const canvas = document.createElement('canvas')
    const ctx = canvas.getContext('2d')
    canvas.width = viewport.width
    canvas.height = viewport.height
    canvas.style.width = '100%'
    canvas.style.height = 'auto'
    
    await page.render({ canvasContext: ctx, viewport }).promise
    
    if (canvasContainerRef.current) {
      canvasContainerRef.current.innerHTML = ''
      canvasContainerRef.current.appendChild(canvas)
      setCanvasRef(canvas)
    }
  }, [])

  useEffect(() => {
    if (!file || !canvasContainerRef.current) return
    
    const loadFile = async () => {
      if (file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf')) {
        const arrayBuffer = await file.arrayBuffer()
        const doc = await pdfjsLib.getDocument({ data: arrayBuffer }).promise
        setPdfDoc(doc)
        setNumPages(doc.numPages)
        setPageNum(1)
        renderPage(doc, 1)
      } else {
        const canvas = document.createElement('canvas')
        const ctx = canvas.getContext('2d')
        const img = new Image()
        const url = URL.createObjectURL(file)
        img.onload = () => {
          canvas.width = img.width
          canvas.height = img.height
          ctx.drawImage(img, 0, 0)
          canvasContainerRef.current.innerHTML = ''
          canvasContainerRef.current.appendChild(canvas)
          setCanvasRef(canvas)
          URL.revokeObjectURL(url)
        }
        img.src = url
      }
    }
    loadFile()
  }, [file, renderPage])

  const getMousePos = (e) => {
    const rect = canvasRef.getBoundingClientRect()
    const scaleX = canvasRef.width / rect.width
    const scaleY = canvasRef.height / rect.height
    const clientX = e.clientX || (e.touches && e.touches[0].clientX)
    const clientY = e.clientY || (e.touches && e.touches[0].clientY)
    return {
      x: (clientX - rect.left) * scaleX,
      y: (clientY - rect.top) * scaleY
    }
  }

  const handleStart = (e) => {
    if (!selectedField || !canvasRef) return
    setIsDrawing(true)
    setStartPos(getMousePos(e))
    setCurrentRect(null)
  }

  const handleMove = (e) => {
    if (!isDrawing) return
    const pos = getMousePos(e)
    setCurrentRect({
      x: Math.min(startPos.x, pos.x),
      y: Math.min(startPos.y, pos.y),
      w: Math.abs(startPos.x - pos.x),
      h: Math.abs(startPos.y - pos.y)
    })
  }

  const handleEnd = async () => {
    if (!isDrawing || !currentRect || currentRect.w < 8 || currentRect.h < 8) {
      setIsDrawing(false)
      setCurrentRect(null)
      return
    }
    setIsDrawing(false)
    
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
      <div className="field-buttons" style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem', marginBottom: '0.5rem' }}>
        {fields.map(f => (
          <button 
            key={f.id} 
            type="button"
            className={`btn ${selectedField === f.id ? 'btn-primary' : 'btn-secondary'}`}
            onClick={() => setSelectedField(f.id)}
            style={{ fontSize: '0.8rem', padding: '0.25rem 0.5rem' }}
          >
            {f.label}
          </button>
        ))}
      </div>
      
      {numPages > 1 && (
        <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '0.5rem', alignItems: 'center' }}>
          <button type="button" className="btn btn-sm" onClick={() => { const p = Math.max(1, pageNum - 1); setPageNum(p); renderPage(pdfDoc, p); }}>&lt;</button>
          <span>Página {pageNum} de {numPages}</span>
          <button type="button" className="btn btn-sm" onClick={() => { const p = Math.min(numPages, pageNum + 1); setPageNum(p); renderPage(pdfDoc, p); }}>&gt;</button>
        </div>
      )}
      
      <div 
        ref={canvasContainerRef}
        onMouseDown={handleStart}
        onMouseMove={handleMove}
        onMouseUp={handleEnd}
        onTouchStart={handleStart}
        onTouchMove={handleMove}
        onTouchEnd={handleEnd}
        style={{ 
          position: 'relative', 
          cursor: selectedField ? 'crosshair' : 'default',
          border: '1px solid #ccc',
          userSelect: 'none'
        }}
      >
        {currentRect && (
          <div style={{
            position: 'absolute',
            left: `${(currentRect.x / canvasRef.width) * 100}%`,
            top: `${(currentRect.y / canvasRef.height) * 100}%`,
            width: `${(currentRect.w / canvasRef.width) * 100}%`,
            height: `${(currentRect.h / canvasRef.height) * 100}%`,
            border: '2px solid #d4a843',
            background: 'rgba(212, 168, 67, 0.2)',
            pointerEvents: 'none'
          }} />
        )}
      </div>
      {isProcessing && <p>Procesando...</p>}
    </div>
  )
}
