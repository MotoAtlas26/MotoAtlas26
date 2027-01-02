/**
 * Invoice Parser Utility
 * Extracts structured data from PDF invoices using pdfjs-dist
 * Provides regex-based parsing for Spanish invoice formats
 */

// Dynamic import for pdfjs-dist to avoid SSR issues
let pdfjsLib = null

async function loadPdfjs() {
  if (!pdfjsLib) {
    pdfjsLib = await import('pdfjs-dist')
    // Set worker source
    pdfjsLib.GlobalWorkerOptions.workerSrc = new URL("pdfjs-dist/build/pdf.worker.min.mjs", import.meta.url).toString()
  }
  return pdfjsLib
}

import Tesseract from 'tesseract.js'

/**
 * Extract text content from a PDF file, with OCR fallback for scanned/image PDFs
 * @param {File|Blob|ArrayBuffer} file - PDF file
 * @returns {Promise<string>} - Extracted text content
 */
export async function extractTextFromPDF(file) {
  const pdfjs = await import('pdfjs-dist')
  // Set worker source
  pdfjs.GlobalWorkerOptions.workerSrc = new URL("pdfjs-dist/build/pdf.worker.min.mjs", import.meta.url).toString()

  let arrayBuffer
  if (file instanceof File || file instanceof Blob) {
    arrayBuffer = await file.arrayBuffer()
  } else if (file instanceof ArrayBuffer) {
    arrayBuffer = file
  } else {
    throw new Error('Invalid file type for PDF extraction')
  }

  const isImage = file.type && file.type.startsWith('image/')

  // If file is an image, use Tesseract directly
  if (isImage) {
    const ocrResult = await Tesseract.recognize(file, 'spa', {
      logger: m => console.log('OCR progress:', m)
    })
    return ocrResult.data.text
  }

  // Try regular text extraction first
  let fullText = ''
  const pdf = await pdfjs.getDocument({ data: arrayBuffer }).promise

  for (let i = 1; i <= pdf.numPages; i++) {
    const page = await pdf.getPage(i)
    const textContent = await page.getTextContent()
    const pageText = textContent.items
      .map(item => item.str)
      .join(' ')
    fullText += pageText + '\n'
  }

  // If text is empty or too short, use OCR
  const textLength = fullText.trim().length
  const needsOCR = textLength < 30

  if (needsOCR) {
    // Use OCR via tesseract.js on rendered canvas pages
    for (let i = 1; i <= pdf.numPages; i++) {
      const page = await pdf.getPage(i)
      // Render page to canvas at scale 2 for better OCR accuracy
      const viewport = page.getViewport({ scale: 1 })
      const canvas = document.createElement('canvas')
      canvas.width = viewport.width * 2
      canvas.height = viewport.height * 2
      const ctx = canvas.getContext('2d')
      if (ctx) {
        const renderContext = {
          canvasContext: ctx,
          viewport: viewport
        }
        await page.render(renderContext).promise
        // Use Tesseract to recognize text from canvas
        const dataURL = canvas.toDataURL('image/png')
        const ocrResult = await Tesseract.recognize(dataURL, 'spa', {
          logger: m => console.log('OCR progress:', m)
        })
        fullText += ocrResult.data.text + '\n'
      }
    }
  }

  return fullText
}

/**
 * Parse invoice text and extract structured data
 * @param {string} text - Raw text from PDF
 * @returns {Object} - Parsed invoice data
 */
export function parseInvoiceText(text) {
  const result = {
    date: null,
    invoiceNumber: null,
    odometerKm: null,
    workshopName: null,
    items: [],
    totalAmount: null,
    plate: null,
    rawText: text
  }

  // Normalize text
  const normalizedText = text.replace(/\s+/g, ' ').trim()
  const lines = text.split('\n').map(l => l.trim()).filter(l => l.length > 0)

  // 1. Extract DATE - Specific pattern first to avoid F. VENTA
  const datePatterns = [
    // Fecha factura DD-MM-YYYY (specific, captures before F. VENTA/F. ENTRADA)
    /fecha\s*(?:de\s*)?factura[:\s]+(\d{1,2}[\/\-]\d{1,2}[\/\-]\d{4})/i,
    // DD/MM/YYYY or DD-MM-YYYY
    /(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})/,
    // YYYY-MM-DD
    /(\d{4})[\/\-](\d{1,2})[\/\-](\d{1,2})/,
    // DD de MES de YYYY (Spanish)
    /(\d{1,2})\s+de\s+(enero|febrero|marzo|abril|mayo|junio|julio|agosto|septiembre|octubre|noviembre|diciembre)\s+de\s+(\d{4})/i,
    // Fecha: DD/MM/YYYY (before F. VENTA or F. ENTRADA)
    /fecha[:\s]+(\d{1,2}[\/\-]\d{1,2}[\/\-]\d{4})/i,
    // Date: YYYY-MM-DD
    /date[:\s]+(\d{4}[\/\-]\d{1,2}[\/\-]\d{1,2})/i
  ]

  for (const pattern of datePatterns) {
    const match = normalizedText.match(pattern)
    if (match) {
      let day, month, year
      if (pattern.source.includes('enero|febrero')) {
        // Spanish month name format
        day = parseInt(match[1])
        const monthNames = {
          enero: 1, febrero: 2, marzo: 3, abril: 4, mayo: 5, junio: 6,
          julio: 7, agosto: 8, septiembre: 9, octubre: 10, noviembre: 11, diciembre: 12
        }
        month = monthNames[match[2].toLowerCase()]
        year = parseInt(match[3])
      } else if (pattern.source.startsWith('(\\d{4})')) {
        // YYYY-MM-DD format
        year = parseInt(match[1])
        month = parseInt(match[2])
        day = parseInt(match[3])
      } else {
        // DD/MM/YYYY format
        day = parseInt(match[1])
        month = parseInt(match[2])
        year = parseInt(match[3])
      }
      
      if (year >= 2000 && year <= 2030 && month >= 1 && month <= 12 && day >= 1 && day <= 31) {
        result.date = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`
        break
      }
    }
  }

  // 2. Extract INVOICE NUMBER - Specific pattern first
  const invoicePatterns = [
    // New pattern for "factura taller RT22834" format (requires at least 1 digit)
    /factura\s*(?:taller|n[º°\.]*)[:\s]+([A-Z0-9\-\/]{3,20})/i,
    // General invoice number patterns
    /(?:factura|invoice|n[º°\.\s]*|num[.\s]*)[:\s]*([A-Z0-9\-\/]+)/i,
    /(?:serie|series)[:\s]*([A-Z0-9\-\/]+)/i,
    /^([A-Z]{1,3}[\-\/]?\d{4,})/m
  ]

  for (const pattern of invoicePatterns) {
    const match = normalizedText.match(pattern)
    if (match && match[1]) {
      result.invoiceNumber = match[1].trim().toUpperCase()
      break
    }
  }

  // 3. Extract ODOMETER/KILOMETERS - Specific pattern first
  const kmPatterns = [
    // Specific pattern for "kms.: 1.031" format taller español
    /kms?\.?[:\s]+([\d\.\,]+)/i,
    // General pattern with explicit colon or dot
    /(?:kms\.?|kil[oó]metros?|kilometraje|od[oó]metro)[:\s]+([\d\.\,]+)/i,
    // Loose pattern (avoid capturing "Km 6" from address)
    /([\d\.\,]+)\s*km/i,
    /kilometraje[:\s]*([\d\.\,]+)/i
  ]

  for (const pattern of kmPatterns) {
    const match = normalizedText.match(pattern)
    if (match && match[1]) {
      const km = parseFloat(match[1].replace(/[,\.]/g, ''))
      if (!isNaN(km) && km > 0 && km < 1000000) {
        result.odometerKm = km
        break
      }
    }
  }

  // 4. Extract WORKSHOP NAME - Look for known patterns
  const workshopPatterns = [
    /(?:taller|workshop|concesionario|dealer)[:\s]*([A-ZÁÉÍÓÚÑa-záéíóúñ\s]+?)(?:\n|$|,|\.|CIF|NIF)/i,
    /(?:emitido por|expedido por)[:\s]*([A-ZÁÉÍÓÚÑa-záéíóúñ\s]+?)(?:\n|$|,|\.|CIF|NIF)/i
  ]

  for (const pattern of workshopPatterns) {
    const match = normalizedText.match(pattern)
    if (match && match[1]) {
      const name = match[1].trim()
      if (name.length > 3 && name.length < 100) {
        result.workshopName = name
        break
      }
    }
  }

  // If no workshop found with patterns, try to match against DB workshops
  if (!result.workshopName && workshops) {
    const workshopNames = workshops.map(w => w.name.toLowerCase())
    for (const workshopName of workshopNames) {
      if (normalizedText.toLowerCase().includes(workshopName)) {
        result.workshopName = workshopName
        break
      }
    }
  }

  // 5. Extract LINE ITEMS
  // Pattern: Description - Quantity x Unit Price = Subtotal
  const itemPatterns = [
    // Standard: Description  Qty  UnitPrice  Total
    /([A-ZÁÉÍÓÚÑa-záéíóúñ0-9\s\.\-\/\(\)]{5,80}?)\s+(\d+[,\.]?\d*)\s+([\d,]+\.?\d*)\s+([\d,]+\.?\d*)/g,
    // With € symbol
    /([A-ZÁÉÍÓÚÑa-záéíóúñ0-9\s\.\-\/\(\)]{5,80}?)\s+(\d+[,\.]?\d*)\s*[xX]\s*([\d,]+\.?\d*)\s*€?\s*([\d,]+\.?\d*)/g,
    // Simple: Description - Price
    /([A-ZÁÉÍÓÚÑa-záéíóúñ0-9\s\.\-\/\(\)]{5,80}?)\s+(\d+[,\.]?\d*)\s*€/g
  ]

  const items = []
  for (const pattern of itemPatterns) {
    let match
    pattern.lastIndex = 0
    while ((match = pattern.exec(normalizedText)) !== null) {
      const description = match[1].trim()
      const quantity = parseFloat(match[2].replace(',', '.'))
      const unitPrice = parseFloat(match[3].replace(',', '.'))
      const subtotal = match[4] ? parseFloat(match[4].replace(',', '.')) : quantity * unitPrice
      
      if (description.length > 3 && !isNaN(quantity) && !isNaN(unitPrice) && quantity > 0) {
        items.push({
          id: crypto.randomUUID(),
          description,
          category: categorizeItem(description),
          quantity,
          unitPrice,
          subtotal
        })
      }
    }
    if (items.length > 0) break
  }

  result.items = items

  // 6. Extract TOTAL AMOUNT - Specific pattern first
  const totalPatterns = [
    // Explicit total pattern (avoid taking 0.01 or loose amounts)
    /(?:total\s*(?:factura|a\s*pagar|importe)?|importe\s*total)[:\s]*([\d\.\,]+)\s*€?/i,
    /(?:total|importe total|total a pagar|total factura)[:\s]*([\d,]+\.?\d*)\s*€/i,
    /(?:total|importe total|total a pagar|total factura)[:\s]*€\s*([\d,]+\.?\d*)/i,
    /TOTAL[:\s]*([\d,]+\.?\d*)/i,
    /([\d,]+\.?\d*)\s*€\s*$/m
  ]

  // Apply total patterns
  for (const pattern of totalPatterns) {
    const match = normalizedText.match(pattern)
    if (match && match[1]) {
      result.totalAmount = parseFloat(match[1].replace(',', '.'))
      break
    }
  }

  // 7. Extract PLATE NUMBER (matricula) - Spanish format: current (e.g., 3919NHZ) or provincial old (e.g., X-XXXX-XX)
  const platePattern = /(?:matr[ií]cula|patente|placa|plate)?[:\s]*(\d{4}[\s\-]?[B-DF-HJ-NP-TV-Z]{3}|[A-Z]{1,2}[\s\-]?\d{4}[\s\-]?[A-Z]{1,2}|[A-Z0-9\-\s]{5,12})/i
  result.plate = null // Will be set below

  // Normalize plate function
  const normalizePlate = (plate) => {
    return (plate || '').replace(/[\s\-]+/g, '').toUpperCase()
  }

  // Extract plate from text using the pattern
  const plateMatch = text.match(platePattern)
  if (plateMatch && plateMatch[1]) {
    result.plate = plateMatch[1].trim()
  }

  // Normalize extracted plate for motorcycle matching
  const normalizedExtractedPlate = normalizePlate(result.plate)

  // 8. Extract WORKSHOP MATCH using matchWorkshop helper
  result.workshopMatch = matchWorkshop(result.workshopName)

  return result
}

/**
 * Match workshop name from extracted text against DB workshops
 * @param {string|undefined} workshopName - Workshop name from PDF text
 * @param {Array} workshops - Workshops array from DB
 * @returns {Object|undefined} - Matched workshop or undefined
 */
export function matchWorkshop(workshopName, workshops) {
  if (!workshopName || !workshops) return undefined

  const normalizedWorkshop = workshopName.replace(/[\s\-]+/g, '').toUpperCase()

  return workshops.find(w => 
    w.name && w.name.replace(/[\s\-]+/g, '').toUpperCase() === normalizedWorkshop
  )
}

/**
 * Categorize invoice item by description
 * @param {string} description - Item description
 * @returns {string} - Category
 */
function categorizeItem(description) {
  const lower = description.toLowerCase()
  if (/aceite|motor|lubricante/i.test(lower)) return 'mantenimiento'
  if (/filtro|filtros/i.test(lower)) return 'filtros'
  if (/neumatico|llanta|neumatico/i.test(lower)) return 'neumáticos'
  if (/repuestos|pieza|recambio/i.test(lower)) return 'repuestos'
  if (/lavado|limpieza|estetica/i.test(lower)) return 'estetica'
  return 'otros'
}

/**
 * Parse invoice file (PDF or image) and extract data
 * @param {File|Blob} file - Invoice file
 * @param {Array} workshops - Workshops list from DB (optional)
 * @returns {Promise<Object>} - Parsed invoice data with workshop matching
 */
export async function parseInvoiceFile(file, workshops) {
  const text = await extractTextFromPDF(file)
  const parsed = parseInvoiceText(text)

  // Match workshop if we have a list
  if (workshops && parsed.workshopName) {
    parsed.workshopMatch = matchWorkshop(parsed.workshopName, workshops)
  }

  return parsed
}

/**
 * Parse flexible date formats from invoice text
 * @param {string} rawText - Raw text to search for date
 * @returns {string|null} - Date in YYYY-MM-DD format or null
 */
export function parseFlexibleDate(rawText) {
  if (!rawText) return null

  const text = rawText.trim()

  // Spanish month names mapping
  const monthNames = {
    enero: 1, febrero: 2, marzo: 3, abril: 4, mayo: 5, junio: 6,
    julio: 7, agosto: 8, septiembre: 9, octubre: 10, noviembre: 11, diciembre: 12
  }

  // Patterns to search for date in text
  const datePatterns = [
    // Date labels to prioritize
    /(?:fecha\s*(?:de\s*)?factura|fecha\s*(?:de\s*)?emisión|fecha\s*(?:de\s*)?expedición|f\.?\s*factura|fecha)[:\s]+/i,
    // DD/MM/YYYY
    /(\d{1,2})[\/\-\.](\d{1,2})[\/\-\.](\d{2,4})/,
    // DD-MM-YYYY
    /(\d{1,2})[\/\-\.](\d{1,2})[\/\-\.](\d{2,4})/,
    // DD.MM.YYYY
    /(\d{1,2})[\/\-\.](\d{1,2})[\/\-\.](\d{2,4})/,
    // YYYY-MM-DD
    /(\d{4})[\/\-\.](\d{1,2})[\/\-\.](\d{1,2})/,
    // YYYY/MM/DD
    /(\d{4})[\/\-\.](\d{1,2})[\/\-\.](\d{1,2})/,
    // DD de MES de YYYY (Spanish full)
    /(\d{1,2})\s+de\s+(enero|febrero|marzo|abril|mayo|junio|julio|agosto|septiembre|octubre|noviembre|diciembre)\s+de\s+(\d{2,4})/i,
    // DD MES YYYY (Spanish abbreviated)
    /(\d{1,2})\s+(ene|feb|mar|abr|may|jun|jul|ago|sep|oct|nov|dic)\s+(\d{2,4})/i,
    // DD-MES-YYYY (hyphenated abbreviated)
    /(\d{1,2})[-\.](ene|feb|mar|abr|may|jun|jul|ago|sep|oct|nov|dic)[-\.](\d{2,4})/i,
    // DD/MES/YY (2-digit year)
    /(\d{1,2})[\/\-\.](ene|feb|mar|abr|may|jun|jul|ago|sep|oct|nov|dic)[\/\-\.](\d{2})/i,
    // DD/MM/YY (2-digit year)
    /(\d{1,2})[\/\-\.](\d{1,2})[\/\-\.](\d{2})/i,
    // Date: YYYY-MM-DD
    /date[:\s]+(\d{4}[\/\-\.]\d{1,2}[\/\-\.]\d{1,2})/i
  ]

  for (const pattern of datePatterns) {
    const match = text.match(pattern)
    if (!match) continue

    let day, month, year

    // Check if this is a label pattern (we want the date after it)
    if (pattern.source.includes('fecha[:\\s]+') || pattern.source.includes('date[:\\s]+')) {
      // Extract the actual date part (after the label)
      const datePart = match[0].replace(pattern.source, '').trim()
      // Try to match date patterns again on the date part
      const dateMatch = datePart.match(/(\d{1,2})[\/\-\.](\d{1,2})[\/\-\.](\d{2,4})/)
      if (dateMatch) {
        day = parseInt(dateMatch[1])
        month = parseInt(dateMatch[2])
        year = parseInt(dateMatch[3])
      } else {
        // Try month name pattern
        const monthNameMatch = datePart.match(/(\d{1,2})\s+de\s+(enero|febrero|marzo|abril|mayo|junio|julio|agosto|septiembre|octubre|noviembre|diciembre)\s+de\s+(\d{2,4})/i)
        if (monthNameMatch) {
          day = parseInt(monthNameMatch[1])
          month = monthNames[monthNameMatch[2].toLowerCase()]
          year = parseInt(monthNameMatch[3])
        } else {
          continue
        }
      }
    } else if (pattern.source.includes('ene|feb|mar|abr|may|jun|jul|ago|sep|oct|nov|dic')) {
      // Abbreviated month name pattern
      day = parseInt(match[1])
      month = monthNames[match[2].toLowerCase()]
      year = parseInt(match[3])
    } else if (pattern.source.startsWith('(\\d{4})')) {
      // YYYY-MM-DD or YYYY/MM/DD format
      year = parseInt(match[1])
      month = parseInt(match[2])
      day = parseInt(match[3])
    } else {
      // DD/MM/YYYY or DD-MM-YYYY or DD.MM.YYYY
      day = parseInt(match[1])
      month = parseInt(match[2])
      year = parseInt(match[3])
    }

    // Validate date
    if (year >= 2000 && year <= 2030 && month >= 1 && month <= 12 && day >= 1 && day <= 31) {
      return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`
    }

    // Also accept 2-digit years (20YY)
    if (year >= 0 && year <= 99 && month >= 1 && month <= 12 && day >= 1 && day <= 31) {
      const fullYear = year >= 50 ? 1900 + year : 2000 + year
      return `${fullYear}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`
    }
  }

  return null
}

/**
 * Parse flexible amount formats from invoice text
 * @param {string} rawText - Raw text to search for amount
 * @returns {number|null} - Amount as number or null
 */
export function parseFlexibleAmount(rawText) {
  if (!rawText) return null

  const text = rawText.trim()

  // Patterns to search for amount in text
  const amountPatterns = [
    // Explicit total patterns (prioritize these)
    /(?:total\s*(?:factura|a\s*pagar|importe)?|importe\s*total|total\s*iva\s*incluido)[:\s]*([\d\.\,]+)\s*€?/i,
    /(?:total|importe total|total a pagar|total factura)[:\s]*([\d\.\,]+)\s*€?/i,
    /(?:total|importe total|total a pagar|total factura)[:\s]*€\s*([\d\.\,]+)/i,
    /TOTAL[:\s]*([\d\.\,]+)/i,
    /([\d\.\,]+)\s*€\s*$/m,
    // Last amount in text (fallback)
    /([\d\.\,]+)$/m
  ]

  for (const pattern of amountPatterns) {
    const match = text.match(pattern)
    if (!match || !match[1]) continue

    const amountStr = match[1].trim()

    // Remove any currency symbols or text
    const cleanAmount = amountStr.replace(/[^\d\.\,]/g, '')

    // Parse amount: European format (1.234,56) or US format (1,234.56)
    const amount = parseFloat(cleanAmount.replace(/\./g, '').replace(',', '.'))

    if (!isNaN(amount) && amount > 0) {
      return amount
    }
  }

  return null
}

/**
 * Parse flexible kilometer formats from invoice text
 * @param {string} rawText - Raw text to search for kilometers
 * @returns {number|null} - Kilometers as number or null
 */
export function parseFlexibleKm(rawText) {
  if (!rawText) return null

  const text = rawText.trim()

  // Patterns to search for kilometers in text
  const kmPatterns = [
    // Specific pattern for "kms.: 1.031" format taller español
    /kms?\.?[:\s]+([\d\.\,]+)/i,
    // General pattern with explicit colon or dot
    /(?:kms\.?|kil[oó]metros?|kilometraje|od[oó]metro)[:\s]+([\d\.\,]+)/i,
    // Loose pattern (avoid capturing "Km 6" from address)
    /([\d\.\,]+)\s*km/i,
    // Kilometraje with colon
    /kilometraje[:\s]*([\d\.\,]+)/i
  ]

  for (const pattern of kmPatterns) {
    const match = text.match(pattern)
    if (!match || !match[1]) continue

    const kmStr = match[1].trim()

    // Remove any text after the number
    const cleanKm = kmStr.split(/[\s,;]+/)[0]

    // Parse kilometers: European format (1.031) or US format (1,031)
    const km = parseInt(cleanKm.replace(/\./g, '').replace(',', ''))

    if (!isNaN(km) && km > 0 && km < 1000000) {
      return km
    }
  }

  return null
}

/**
 * Parse flexible invoice number formats from invoice text
 * @param {string} rawText - Raw text to search for invoice number
 * @returns {string|null} - Invoice number as string or null
 */
export function parseFlexibleInvoiceNumber(rawText) {
  if (!rawText) return null

  const text = rawText.trim()

  // Patterns to search for invoice number in text
  const invoicePatterns = [
    // Remove labels before the number
    /(?:factura\s*(?:taller|n[º°\.]*)|n[º°]|num[.\s]*|serie|series)[:\s]*([A-Z0-9\-\/]+)/i,
    // General invoice number patterns
    /(?:factura|invoice)[:\s]*([A-Z0-9\-\/]+)/i,
    // Series patterns
    /(?:serie|series)[:\s]*([A-Z0-9\-\/]+)/i,
    // Code patterns at start of line
    /^([A-Z]{1,3}[\-\/]?\d{4,})/m,
    // Code patterns with letters and numbers
    /([A-Z]{1,3}[\-\/]?\d{4,}[\-\/]?[A-Z0-9]*)/i
  ]

  for (const pattern of invoicePatterns) {
    const match = text.match(pattern)
    if (!match || !match[1]) continue

    let invoiceNumber = match[1].trim()

    // Remove any trailing punctuation
    invoiceNumber = invoiceNumber.replace(/[.,;:]+$/, '')

    // Remove any leading labels that might have been captured
    invoiceNumber = invoiceNumber.replace(/^(?:factura|invoice|n[º°]|num|serie|series)[:\s]*/i, '')

    // Clean up the number
    invoiceNumber = invoiceNumber.replace(/\s+/g, '').toUpperCase()

    if (invoiceNumber.length > 0 && invoiceNumber.length < 50) {
      return invoiceNumber
    }
  }

  return null
}