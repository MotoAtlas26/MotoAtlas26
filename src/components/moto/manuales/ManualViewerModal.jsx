import React, { useState, useEffect } from 'react';
import { CheckIcon, DownloadIcon, XIcon, ExternalLinkIcon } from '../../shared/Icons';

export default function ManualViewerModal({
  manual,
  motoName = '',
  onClose,
  onToggleStep,
  onResetSteps,
  onRegisterMaintenance,
}) {
  const [registeredMsg, setRegisteredMsg] = useState('');

  const [blobUrl, setBlobUrl] = useState(null);

  useEffect(() => {
    if (manual?.fileData) {
      // Soporte para Blob nativo o base64 antiguo
      let { fileData: rawData, fileType: rawType } = manual;
      let contentType = rawType || 'application/pdf';

      // Si es Blob, crear URL directamente
      if (rawData instanceof Blob) {
        const url = URL.createObjectURL(rawData);
        setBlobUrl(url);
        // Limpiar cuando se cierra o cambia de manual
        return () => URL.revokeObjectURL(url);
      }

      // Si es base64 antiguo (string), convertir a Blob
      if (typeof rawData === 'string' && rawData.startsWith('data:')) {
        const parts = rawData.split(',');
        const mimeMatch = parts[0].match(/:(.*?);/);
        if (mimeMatch) contentType = mimeMatch[1];
        const base64Data = parts[1];
        const byteCharacters = atob(base64Data);
        const byteNumbers = new Array(byteCharacters.length);
        for (let i = 0; i < byteCharacters.length; i++) {
          byteNumbers[i] = byteCharacters.charCodeAt(i);
        }
        const byteArray = new Uint8Array(byteNumbers);
        const blob = new Blob([byteArray], { type: contentType });
        const url = URL.createObjectURL(blob);
        setBlobUrl(url);
        return () => URL.revokeObjectURL(url);
      }

      // Si ya es un Blob URL string (empezando con blob:)
      if (typeof rawData === 'string' && rawData.startsWith('blob:')) {
        setBlobUrl(rawData);
        return () => URL.revokeObjectURL(rawData);
      }
    }
  }, [manual]);

  if (!manual) return null;

  const steps = Array.isArray(manual.steps) ? manual.steps : [];
  const completedCount = steps.filter((s) => s.done).length;
  const progress = steps.length > 0 ? Math.round((completedCount / steps.length) * 100) : 0;

  const isPdf = manual.fileType?.includes('pdf') || manual.fileName?.toLowerCase().endsWith('.pdf');
  const isImage = manual.fileType?.startsWith('image/');

  // Obtener specs: nuevo formato (array) o migrar desde campos antiguos
  const getSpecs = () => {
    if (Array.isArray(manual.specs) && manual.specs.length > 0) {
      return manual.specs.filter(s => s.screw?.trim() || s.torque?.trim() || s.pageRef?.trim() || s.comment?.trim());
    }
    // Migración desde campos antiguos
    const legacySpecs = [];
    if (manual.torqueSpecs?.trim() || manual.pageRef?.trim()) {
      legacySpecs.push({
        screw: '',
        torque: manual.torqueSpecs?.trim() || '',
        pageRef: manual.pageRef?.trim() || '',
        comment: '',
      });
    }
    return legacySpecs;
  };

  const specs = getSpecs();
  const hasSpecs = specs.length > 0;

  const handleRegister = async () => {
    await onRegisterMaintenance(manual);
    setRegisteredMsg('Mantenimiento registrado en el historial de la moto.');
    setTimeout(() => setRegisteredMsg(''), 4000);
  };

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        background: 'rgba(0,0,0,0.75)',
        zIndex: 1000,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '1rem',
      }}
      onClick={onClose}
    >
      <div
        className="card"
        style={{
          width: '100%',
          maxWidth: '960px',
          maxHeight: '90vh',
          overflowY: 'auto',
          padding: '1.5rem',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Cabecera */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '1rem', marginBottom: '1rem' }}>
          <div>
            <span style={{ fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.05em', color: 'var(--color-primary)', fontWeight: 600 }}>
              {manual.category} {motoName ? `· ${motoName}` : ''}
            </span>
            <h2 style={{ margin: '0.25rem 0 0', color: 'var(--color-text-primary)' }}>{manual.title}</h2>
          </div>
          <button type="button" className="btn btn-secondary" onClick={onClose} title="Cerrar">
            <XIcon width={18} height={18} />
          </button>
        </div>

        {/* Datos técnicos - Pares de apriete y referencias */}
        {hasSpecs && (
          <div
            style={{
              padding: '0.9rem 1rem',
              borderRadius: '10px',
              background: 'rgba(255,255,255,0.03)',
              border: '1px solid var(--color-card-border)',
              marginBottom: '1.25rem',
              fontSize: '0.875rem',
            }}
          >
            <strong style={{ color: 'var(--color-text-secondary)', display: 'block', marginBottom: '0.5rem' }}>
              Pares de apriete y referencias por tornillo ({specs.length})
            </strong>
            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.8125rem' }}>
                <thead>
                  <tr style={{ borderBottom: '2px solid var(--color-card-border)' }}>
                    <th style={{ textAlign: 'left', padding: '0.5rem 0.75rem', color: 'var(--color-text-secondary)', fontWeight: 600, whiteSpace: 'nowrap' }}>Tornillo / Pieza</th>
                    <th style={{ textAlign: 'left', padding: '0.5rem 0.75rem', color: 'var(--color-text-secondary)', fontWeight: 600, whiteSpace: 'nowrap' }}>Par / Dato</th>
                    <th style={{ textAlign: 'left', padding: '0.5rem 0.75rem', color: 'var(--color-text-secondary)', fontWeight: 600, whiteSpace: 'nowrap' }}>Pág. ref.</th>
                    <th style={{ textAlign: 'left', padding: '0.5rem 0.75rem', color: 'var(--color-text-secondary)', fontWeight: 600 }}>Comentario</th>
                  </tr>
                </thead>
                <tbody>
                  {specs.map((spec, idx) => (
                    <tr key={spec.id || idx} style={{ borderBottom: '1px solid var(--color-card-border)' }}>
                      <td style={{ padding: '0.5rem 0.75rem', color: 'var(--color-text-primary)' }}>{spec.screw || <em style={{ opacity: 0.4 }}>—</em>}</td>
                      <td style={{ padding: '0.5rem 0.75rem', color: 'var(--color-text-primary)', fontFamily: 'monospace' }}>{spec.torque || <em style={{ opacity: 0.4 }}>—</em>}</td>
                      <td style={{ padding: '0.5rem 0.75rem', color: 'var(--color-text-primary)' }}>{spec.pageRef || <em style={{ opacity: 0.4 }}>—</em>}</td>
                      <td style={{ padding: '0.5rem 0.75rem', color: 'var(--color-text-primary)' }}>{spec.comment || <em style={{ opacity: 0.4 }}>—</em>}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
        {manual.notes && !hasSpecs && (
          <div
            style={{
              padding: '0.9rem 1rem',
              borderRadius: '10px',
              background: 'rgba(255,255,255,0.03)',
              border: '1px solid var(--color-card-border)',
              marginBottom: '1.25rem',
              fontSize: '0.875rem',
            }}
          >
            <strong style={{ color: 'var(--color-text-secondary)' }}>Notas:</strong>
            <div style={{ color: 'var(--color-text-primary)', marginTop: '0.2rem' }}>{manual.notes}</div>
          </div>
        )}

        {/* Checklist interactivo */}
        {steps.length > 0 && (
          <div style={{ marginBottom: '1.25rem', padding: '1rem', borderRadius: '10px', border: '1px solid var(--color-card-border)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.6rem' }}>
              <strong style={{ color: 'var(--color-text-primary)' }}>
                Checklist de mantenimiento ({completedCount}/{steps.length} · {progress}%)
              </strong>
              {completedCount > 0 && (
                <button type="button" className="btn btn-secondary btn-sm" onClick={() => onResetSteps(manual)}>
                  Reiniciar pasos
                </button>
              )}
            </div>

            <div style={{ height: '6px', borderRadius: '999px', background: 'rgba(255,255,255,0.08)', marginBottom: '0.85rem', overflow: 'hidden' }}>
              <div style={{ width: `${progress}%`, height: '100%', background: 'var(--color-primary)', transition: 'width 0.2s' }} />
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
              {steps.map((step, idx) => (
                <label
                  key={step.id}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.65rem',
                    padding: '0.55rem 0.75rem',
                    borderRadius: '8px',
                    background: step.done ? 'var(--color-secondary-light)' : 'var(--color-card-border)',
                    border: '1px solid var(--color-card-border)',
                    cursor: 'pointer',
                    textDecoration: step.done ? 'line-through' : 'none',
                    opacity: step.done ? 0.75 : 1,
                  }}
                >
                  <input
                    type="checkbox"
                    checked={!!step.done}
                    onChange={() => onToggleStep(manual, step.id)}
                    style={{ width: '18px', height: '18px', accentColor: 'var(--color-primary)' }}
                  />
                  <span>
                    <strong style={{ marginRight: '0.35rem' }}>{idx + 1}.</strong>
                    {step.text}
                  </span>
                </label>
              ))}
            </div>
          </div>
        )}

        {/* Visor de PDF o Imagen */}
        {!manual.fileData && (
          <div style={{
            padding: '0.9rem 1rem',
            borderRadius: '10px',
            background: 'rgba(255,255,255,0.03)',
            border: '1px solid var(--color-card-border)',
            marginBottom: '1.25rem',
            fontSize: '0.875rem',
            color: 'var(--color-text-secondary)',
          }}>
            <strong style={{ color: 'var(--color-text-secondary)' }}>Aviso:</strong>
            <span style={{ marginLeft: '0.4rem' }}>Este manual aún no tiene ningún PDF adjunto; pulsa <u>Editar</u> para subirlo.</span>
          </div>
        )}

        {/* Visor de PDF o Imagen */}
        {manual.fileData && (
          <div style={{ marginBottom: '1.25rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem', flexWrap: 'wrap', gap: '0.5rem' }}>
              <span style={{ fontSize: '0.875rem', color: 'var(--color-text-secondary)' }}>
                Documento adjunto: <strong>{manual.fileName}</strong>
              </span>
              <div style={{ display: 'flex', gap: '0.5rem' }}>
                <a href={blobUrl || manual.fileData} download={manual.fileName || 'manual.pdf'} className="btn btn-secondary btn-sm">
                  <DownloadIcon width={15} height={15} /> Descargar
                </a>
                {blobUrl && (
                  <button type="button" className="btn btn-secondary btn-sm" onClick={() => window.open(blobUrl, '_blank')}>
                    <ExternalLinkIcon width={15} height={15} /> Abrir en nueva pestaña
                  </button>
                )}
              </div>
            </div>
            {isPdf ? (
              <iframe
                src={blobUrl || manual.fileData}
                title={manual.title}
                style={{ width: '100%', height: '480px', borderRadius: '8px', border: '1px solid var(--color-card-border)' }}
              />
            ) : isImage ? (
              <img
                src={blobUrl || manual.fileData}
                alt={manual.title}
                style={{ maxWidth: '100%', maxHeight: '480px', borderRadius: '8px', display: 'block', margin: '0 auto' }}
              />
            ) : null}
          </div>
        )}

        {registeredMsg && (
          <div style={{ padding: '0.65rem 0.9rem', borderRadius: '8px', background: 'var(--color-secondary-light)', color: '#ffffff', marginBottom: '1rem', fontSize: '0.875rem' }}>
            {registeredMsg}
          </div>
        )}

        {/* Pie */}
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem', flexWrap: 'wrap' }}>
          {/* Mostrar botón de registrar mantenimiento solo para guías DIY, no para owner/workshop */}
          {manual.manualType !== 'owner' && manual.manualType !== 'workshop' && (
            <button type="button" className="btn btn-primary" onClick={handleRegister}>
              <CheckIcon width={16} height={16} /> Registrar mantenimiento realizado
            </button>
          )}
          <button type="button" className="btn btn-secondary" onClick={onClose}>
            Cerrar
          </button>
        </div>
      </div>
    </div>
  );
}
