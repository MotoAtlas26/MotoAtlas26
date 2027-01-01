import { useContext, useEffect, useState } from 'react';
import { useAuth, syncNow, restoreFromDrive } from '../../context/AuthContext';
import { db } from '../../services/db';

const formatBackupDate = (isoString) => {
  if (!isoString) return 'Nunca';
  const d = new Date(isoString);
  if (Number.isNaN(d.getTime())) return 'Nunca';
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const aa = String(d.getFullYear()).slice(-2);
  const hh = String(d.getHours()).padStart(2, '0');
  const min = String(d.getMinutes()).padStart(2, '0');
  return `${dd}/${mm}/${aa} ${hh}:${min}`;
};

export function GoogleDriveSyncCard({ showTitle = true, showDescription = false, db: propDb, lastBackupInfo }) {
  const auth = useAuth();
  const activeDb = propDb || db;
  const {
    isConnected,
    isSyncing,
    lastSync,
    connect,
    disconnect,
    reconnectWithConsent,
    syncStatus,
    setSyncStatus,
    uploadBackup,
    downloadBackup,
  } = auth;

  const [showRestoreConfirm, setShowRestoreConfirm] = useState(false);
  const [restoreConfirmMessage, setRestoreConfirmMessage] = useState('');
  const [error, setError] = useState(null);

  useEffect(() => {
    const handleSynced = () => {
      setSyncStatus('success');
      setTimeout(() => setSyncStatus('idle'), 3000);
    };
    window.addEventListener('motoatlas:drive-synced', handleSynced);
    return () => window.removeEventListener('motoatlas:drive-synced', handleSynced);
  }, [setSyncStatus]);

  const handleConnect = async () => {
    setSyncStatus('syncing');
    try {
      await connect();
      
      // After connecting, check for backup files in Drive
      const { lastBackupInfo } = auth;
      if (lastBackupInfo) {
        // Update the sync status to reflect the remote backup
        setSyncStatus('success');
        setTimeout(() => setSyncStatus('idle'), 3000);
      } else {
        setSyncStatus('success');
        setTimeout(() => setSyncStatus('idle'), 3000);
      }
    } catch (err) {
      setSyncStatus('error');
      setTimeout(() => setSyncStatus('idle'), 3000);
    }
  };

  const handleRenewSession = async () => {
    setSyncStatus('syncing');
    try {
      await reconnectWithConsent();
      setSyncStatus('success');
      setTimeout(() => setSyncStatus('idle'), 3000);
    } catch (err) {
      setSyncStatus('error');
      setTimeout(() => setSyncStatus('idle'), 3000);
    }
  };

  const handleDisconnect = async () => {
    await disconnect();
    setSyncStatus('idle');
  };

  const handleSyncNow = async () => {
    if (!activeDb) {
      console.error('[GoogleDriveSyncCard] DB no disponible');
      setError('Base de datos no disponible');
      return;
    }
    
    setError(null);
    try {
      await syncNow({ db: activeDb, uploadBackup, setSyncStatus, connect });
      setSyncStatus('success');
      setTimeout(() => setSyncStatus('idle'), 3000);
    } catch (err) {
      console.error('[GoogleDriveSyncCard] Error en sincronización:', err);
      setError(err.message || 'Error en la sincronización');
      setSyncStatus('error');
      setTimeout(() => setSyncStatus('idle'), 3000);
    }
  };

  const handleRestore = async () => {
    if (!activeDb) {
      console.error('[GoogleDriveSyncCard] DB no disponible');
      return;
    }
    setShowRestoreConfirm(true);
  };

  const handleRestoreConfirmAction = async () => {
    if (!activeDb) return;
    setShowRestoreConfirm(false);
    setRestoreConfirmMessage('');
    setError(null);
    try {
      await restoreFromDrive({ db: activeDb, downloadBackup, setSyncStatus, connect });
      setRestoreConfirmMessage('Datos restaurados desde Google Drive');
    } catch (err) {
      setError(err.message || 'Error al restaurar');
      setRestoreConfirmMessage('Error al restaurar: ' + err.message);
    }
  };

  const handleRestoreCancel = () => {
    setShowRestoreConfirm(false);
    setRestoreConfirmMessage('');
  };

  const formatLastSynced = (timestamp) => {
    return formatBackupDate(timestamp);
  };

  const formatLastSyncContext = (timestamp) => {
    return formatBackupDate(timestamp);
  };

  // Determinar el estado basado en la comparación de revisiones
  const getSyncStatusText = (lastBackupInfo, lastSyncedRevisionId) => {
    if (!lastBackupInfo) return 'Al día';
    if (!lastSyncedRevisionId) return 'Copia disponible en Drive';
    
    // Si la revisión remota es diferente a la local, hay copia disponible
    if (lastBackupInfo.headRevisionId !== lastSyncedRevisionId) {
      return 'Copia disponible en Drive';
    }
    
    return 'Al día';
  };

  const cardStyle = { maxWidth: '420px', margin: '0 auto', textAlign: 'center' };
  const headerStyle = { display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.25rem', marginBottom: '1rem' };
  const iconStyle = { width: '36px', height: '36px', flexShrink: 0, color: 'var(--color-primary, #3b82f6)' };
  const titleStyle = { margin: 0, fontSize: '1.125rem', fontWeight: 600, color: 'var(--color-text-primary, #1f2937)' };
  const descriptionStyle = { margin: 0, fontSize: '0.875rem', color: 'var(--color-text-secondary, #6b7280)', lineHeight: 1.5 };
  const buttonStyle = { padding: '0.6rem 1.15rem', borderRadius: '10px', fontWeight: 600 };
  const badgeStyle = (variant) => {
    const base = { display: 'inline-flex', alignItems: 'center', gap: '0.35rem', padding: '0.35rem 0.75rem', borderRadius: '9999px', fontSize: '0.75rem', fontWeight: 600, flexShrink: 0 };
    const variants = {
      connected: { background: '#dcfce7', color: '#166534' },
      syncing: { background: '#dbeafe', color: '#1e40af' },
      expired: { background: '#fef3c7', color: '#92400e' },
      local: { background: '#e5e7eb', color: '#374151' },
    };
    return { ...base, ...variants[variant] };
  };

  return (
    <div style={cardStyle}>
      {showTitle && (
        <div style={headerStyle}>
          <div style={iconStyle}>☁️</div>
          <h2 style={titleStyle}>Sincronización Google Drive</h2>
          {showDescription && <p style={descriptionStyle}>Tus datos se sincronizan automáticamente entre dispositivos.</p>}
        </div>
      )}

      {!isConnected ? (
        <button onClick={handleConnect} className="btn btn-primary">Conectar Google Drive</button>
      ) : (
        <>
          <div style={{ display: 'flex', justifyContent: 'center', gap: '0.5rem', marginBottom: '1rem' }}>
            <span style={badgeStyle('connected')}>Conectado</span>
          </div>
          
          <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'center', flexWrap: 'wrap' }}>
            <button onClick={handleSyncNow} className="btn btn-primary" disabled={isSyncing} style={buttonStyle}>Hacer copia</button>
            <button onClick={handleRestore} className="btn btn-secondary" disabled={isSyncing} style={buttonStyle}>Restaurar</button>
            <button onClick={handleDisconnect} className="btn btn-outline" style={buttonStyle}>Desconectar</button>
          </div>

          <div style={{ marginTop: '1rem', fontSize: '0.85rem', color: 'var(--color-text-muted, #6b7280)' }}>
            {/* Mostrar información de la última copia desde Drive */}
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.25rem' }}>
              <span>Última copia:</span>
              <span>{formatBackupDate(lastSync)}</span>
            </div>
            
            {/* Determinar y mostrar el estado correcto */}
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span>Estado:</span>
              <span style={{ 
                fontWeight: 600, 
                color: isSyncing ? '#2563eb' : getSyncStatusText(lastBackupInfo, lastSync) 
              }}>
                {isSyncing ? 'Guardando copia...' : getSyncStatusText(lastBackupInfo, lastSync)}
              </span>
            </div>
            
            {/* Mostrar error si existe */}
            {error && (
              <div style={{ marginTop: '0.5rem', fontSize: '0.8rem', color: '#dc2626' }}>
                {error}
              </div>
            )}
          </div>
        </>
      )}

      {showRestoreConfirm && (
        <div className="modal-overlay">
          <div className="modal-content">
            <h3>¿Restaurar datos?</h3>
            <p>Esto sobrescribirá tus datos locales con la copia de Google Drive.</p>
            <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'center' }}>
              <button onClick={handleRestoreConfirmAction} className="btn btn-primary">Confirmar</button>
              <button onClick={handleRestoreCancel} className="btn btn-outline">Cancelar</button>
            </div>
          </div>
        </div>
      )}
      {restoreConfirmMessage && <p style={{ marginTop: '1rem', fontSize: '0.85rem' }}>{restoreConfirmMessage}</p>}
    </div>
  );
}
