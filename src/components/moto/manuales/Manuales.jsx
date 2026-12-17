import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { useDatabase } from '../../../hooks/useDatabase';
import { PlusIcon, BookIcon, WrenchIcon, TrashIcon, EditIcon, EyeIcon, SettingsIcon } from '../../shared/Icons';
import ManualForm from './ManualForm';
import ManualViewerModal from './ManualViewerModal';
import { useNavigate } from 'react-router-dom';
import { sortOptionsAlphabetically, getOptionLabel } from '../../../utils/sort';

// Formateo del nombre de la moto: [marca/modelo] + placa opcional
const formatMotoName = (moto) => {
  if (!moto) return 'Sin moto';
  const name = [moto.brand || moto.marca, moto.model || moto.modelo].filter(Boolean).join(' ');
  return `${name} ${moto.plate || moto.matricula ? `(${moto.plate || moto.matricula})` : ''}`;
};

// Estilo compartido para inputs y selects (modo oscuro compatible)
const inputStyle = {
  background: 'var(--color-card, #16171B)',
  color: 'var(--color-text-primary, #F2F2F3)',
  border: '1px solid var(--color-card-border, #2A2D35)',
  borderRadius: '8px',
  padding: '0.6rem 0.85rem',
  width: '100%',
  boxSizing: 'border-box',
  fontSize: '0.875rem',
};

// Helper para obtener specs (nuevo formato o migrado desde campos antiguos)
const getSpecs = (manual) => {
  if (Array.isArray(manual.specs) && manual.specs.length > 0) {
    return manual.specs.filter(s => s.screw?.trim() || s.torque?.trim() || s.pageRef?.trim() || s.comment?.trim());
  }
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

export default function Manuales({ selectedMoto = null }) {
  const {
    getAllManuals,
    getManual,
    saveManual,
    updateManual,
    deleteManual,
    saveMaintenance,
    getMotorcycles,
    getMaintenanceCategories,
  } = useDatabase();
  const navigate = useNavigate();

  const [motos, setMotos] = useState([]);
  const [manuals, setManuals] = useState([]);
  const [activeMotoId, setActiveMotoId] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('Todas');
  const [search, setSearch] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [defaultFormType, setDefaultFormType] = useState('diy');
  const [editingManual, setEditingManual] = useState(null);
  const [viewingManual, setViewingManual] = useState(null);
  const [categoriesList, setCategoriesList] = useState([]);
  const [categoriesLoaded, setCategoriesLoaded] = useState(false);

  // Load categories from DB on mount
  useEffect(() => {
    const loadCategories = async () => {
      const data = await getMaintenanceCategories()
      // Normalize names for deduplication: trim + lowercase
      const normalize = (s) => (s || '').trim().toLowerCase()
      const seen = new Set()
      const unique = []
      for (const c of data) {
        const name = c.nombre || c.name || c.category || ''
        if (!seen.has(normalize(name))) {
          seen.add(normalize(name))
          unique.push(name)
        }
      }
      // Sort alphabetically in Spanish, case-insensitive, ignoring leading/trailing spaces
      const sorted = unique.sort((a, b) => a.localeCompare(b, 'es', { sensitivity: 'base' }))
      setCategoriesList(sorted)
      setCategoriesLoaded(true)
    }
    if (!categoriesLoaded) loadCategories()
  }, [getMaintenanceCategories, categoriesLoaded])

  const loadData = useCallback(async () => {
    const [motosList, manualsList] = await Promise.all([getMotorcycles(), getAllManuals()]);
    setMotos(motosList || []);
    setManuals(manualsList || []);
  }, [getMotorcycles, getAllManuals]);

  useEffect(() => {
    loadData();
    window.addEventListener('motoatlas:drive-synced', loadData);
    return () => window.removeEventListener('motoatlas:drive-synced', loadData);
  }, [loadData]);

  // Cerrar formulario si no hay motos y se estaba editando/creando
  useEffect(() => {
    if (motos.length === 0 && showForm) {
      setShowForm(false);
      setEditingManual(null);
    }
  }, [motos.length, showForm]);

  // Empty state when no motorcycles
  if (motos.length === 0) {
    return (
      <div className="card" style={{ padding: '2rem', textAlign: 'center', background: 'rgba(251, 191, 36, 0.1)', borderColor: 'rgba(251, 191, 36, 0.3)' }}>
        <SettingsIcon size={48} style={{ color: 'var(--color-primary)', marginBottom: '1rem', display: 'block', margin: '0 auto 1rem' }} />
        <h3 style={{ margin: '0 0 0.5rem', color: 'var(--color-text-primary)' }}>No hay motos en el garaje</h3>
        <p style={{ margin: '0 0 1.5rem', color: 'var(--color-text-secondary)' }}>
          Registra primero una moto en <strong>Configuración → Listados</strong> para poder asociarle manuales y guías de taller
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

  const motoManuals = manuals.filter((m) => !activeMotoId || String(m.motoId) === String(activeMotoId));

  // Top cards: Manual Oficial and Manual de Taller
  const ownerManual = manuals.find((m) => m.manualType === 'owner' && (!activeMotoId || String(m.motoId) === String(activeMotoId)));
  const workshopManual = manuals.find((m) => m.manualType === 'workshop' && (!activeMotoId || String(m.motoId) === String(activeMotoId)));

  // All manuals from ALL motos (for "Todas las motos" view)
  // When activeMotoId is set, filter by that moto; otherwise show all
  const allManuals = manuals.filter((m) => !activeMotoId || String(m.motoId) === String(activeMotoId));

  // Ordenar: 1º owner, 2º workshop, 3º diy; dentro del mismo tipo, alfabético por título (es)
  const sortedManuals = allManuals.sort((a, b) => {
    const typeOrder = { owner: 1, workshop: 2, diy: 3 };
    const typeA = typeOrder[a.manualType] || 4;
    const typeB = typeOrder[b.manualType] || 4;
    if (typeA !== typeB) return typeA - typeB;
    return String(getOptionLabel(a.title || '')).localeCompare(String(getOptionLabel(b.title || '')), 'es', { sensitivity: 'base' });
  });

  const diyGuides = sortedManuals.filter((m) => {
    if (m.manualType !== 'diy') return false;
    if (categoryFilter !== 'Todas' && m.category !== categoryFilter) return false;
    if (search.trim()) {
      const q = search.toLowerCase();
      const specs = getSpecs(m);
      const specsMatch = specs.some(s =>
        s.screw?.toLowerCase().includes(q) ||
        s.torque?.toLowerCase().includes(q) ||
        s.pageRef?.toLowerCase().includes(q) ||
        s.comment?.toLowerCase().includes(q)
      );
      return (
        m.title?.toLowerCase().includes(q) ||
        m.torqueSpecs?.toLowerCase().includes(q) ||
        m.notes?.toLowerCase().includes(q) ||
        specsMatch
      );
    }
    return true;
  });

  const handleOpenNew = (type = 'diy') => {
    setEditingManual(null);
    setDefaultFormType(type);
    setShowForm(true);
  };

  // Cargar manual completo desde Dexie (para asegurar fileData está disponible)
  const loadManualFull = async (id) => {
    const full = await getManual(id);
    return full || null;
  };

  const handleSaveManual = async (data) => {
    if (data.id) {
      await updateManual(data.id, data);
    } else {
      await saveManual(data);
    }
    setShowForm(false);
    setEditingManual(null);
    await loadData();
  };

  const handleDelete = async (id) => {
    if (!window.confirm('¿Eliminar este manual o guía?')) return;
    await deleteManual(id);
    if (viewingManual?.id === id) setViewingManual(null);
    await loadData();
  };

  const handleToggleStep = async (manual, stepId) => {
    const updatedSteps = (manual.steps || []).map((s) =>
      s.id === stepId ? { ...s, done: !s.done } : s
    );
    await updateManual(manual.id, { steps: updatedSteps });
    const updated = { ...manual, steps: updatedSteps };
    setViewingManual(updated);
    setManuals((prev) => prev.map((m) => (m.id === manual.id ? updated : m)));
  };

  const handleResetSteps = async (manual) => {
    const resetSteps = (manual.steps || []).map((s) => ({ ...s, done: false }));
    await updateManual(manual.id, { steps: resetSteps });
    const updated = { ...manual, steps: resetSteps };
    setViewingManual(updated);
    setManuals((prev) => prev.map((m) => (m.id === manual.id ? updated : m)));
  };

  const handleRegisterMaintenance = async (manual) => {
    const motoObj = motos.find((m) => String(m.id) === String(manual.motoId));
    await saveMaintenance({
      motoId: manual.motoId,
      date: new Date().toISOString().split('T')[0],
      category: manual.category || 'General',
      description: `${manual.title} (Realizado en casa con guía DIY)`,
      odometer: motoObj?.odometer || 0,
      cost: 0,
      notes: [manual.torqueSpecs, manual.notes].filter(Boolean).join(' · '),
      createdAt: new Date().toISOString(),
    });
  };

  const activeMotoObj = activeMotoId ? motos.find((m) => String(m.id) === String(activeMotoId)) : null;
  const activeMotoName = activeMotoObj ? `${activeMotoObj.brand} ${activeMotoObj.model}` : '';

  return (
    <div>
      {/* Cabecera */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem', marginBottom: '1.25rem' }}>
        <div>
          <h2 style={{ margin: 0, color: 'var(--color-text-primary)' }}>Manuales y Guías de Taller</h2>
          <p style={{ margin: '0.25rem 0 0', fontSize: '0.875rem', color: 'var(--color-text-secondary)' }}>
            Manual oficial, manual de taller y fichas paso a paso para mantenimiento en casa
          </p>
        </div>
        {!showForm && (
          <button type="button" className="btn btn-primary" onClick={() => handleOpenNew('diy')}>
            <PlusIcon width={16} height={16} /> Añadir Manual / Guía
          </button>
        )}
      </div>

      {/* Formulario colapsable */}
      {showForm && (
        <ManualForm
          motos={motos}
          initialData={editingManual}
          defaultType={defaultFormType}
          onSave={handleSaveManual}
          onCancel={() => {
            setShowForm(false);
            setEditingManual(null);
          }}
        />
      )}

      {/* Selector de moto (siempre visible) */}
      <div style={{ marginBottom: '1.25rem', maxWidth: '320px' }}>
        <select
          value={activeMotoId}
          onChange={(e) => setActiveMotoId(e.target.value)}
          className="form-select"
        >
          <option value="">Todas las motos</option>
          {sortOptionsAlphabetically(motos, getOptionLabel).map((m) => (
              <option key={m.id} value={m.id}>
                {getOptionLabel(m)}
              </option>
            ))}
        </select>
      </div>

      {/* Tarjetas rápidas: Manual Oficial y Manual de Taller - Solo muestran cuando hay una moto seleccionada */}
      {activeMotoId ? (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '1rem', marginBottom: '1.5rem' }}>
          {/* Manual Oficial */}
          <div className="card" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '1rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
              <BookIcon width={24} height={24} style={{ color: 'var(--color-primary)', flexShrink: 0 }} />
              <div>
                <strong style={{ display: 'block', color: 'var(--color-text-primary)' }}>Manual Oficial del Propietario</strong>
                <span style={{ fontSize: '0.8rem', color: 'var(--color-text-secondary)' }}>
                  {ownerManual ? ownerManual.fileName || ownerManual.title : 'Sin archivo cargado'}
                </span>
              </div>
            </div>
            {ownerManual ? (
              <div style={{ display: 'flex', gap: '0.4rem' }}>
                <button type="button" className="btn btn-primary btn-sm" onClick={() => setViewingManual(ownerManual)}>
                  Abrir
                </button>
                <button type="button" className="btn btn-secondary btn-sm" onClick={() => { setEditingManual(ownerManual); setShowForm(true); }}>
                  <EditIcon width={14} height={14} />
                </button>
              </div>
            ) : (
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => handleOpenNew('owner')}>
                Subir PDF
              </button>
            )}
          </div>

          {/* Manual de Taller */}
          <div className="card" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '1rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
              <WrenchIcon width={24} height={24} style={{ color: 'var(--color-secondary)', flexShrink: 0 }} />
              <div>
                <strong style={{ display: 'block', color: 'var(--color-text-primary)' }}>Manual de Taller / Servicio</strong>
                <span style={{ fontSize: '0.8rem', color: 'var(--color-text-secondary)' }}>
                  {workshopManual ? workshopManual.fileName || workshopManual.title : 'Sin archivo cargado'}
                </span>
              </div>
            </div>
            {workshopManual ? (
              <div style={{ display: 'flex', gap: '0.4rem' }}>
                <button type="button" className="btn btn-primary btn-sm" onClick={() => setViewingManual(workshopManual)}>
                  Abrir
                </button>
                <button type="button" className="btn btn-secondary btn-sm" onClick={() => { setEditingManual(workshopManual); setShowForm(true); }}>
                  <EditIcon width={14} height={14} />
                </button>
              </div>
            ) : (
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => handleOpenNew('workshop')}>
                Subir PDF
              </button>
            )}
          </div>
        </div>
      ) : null}

            {/* Filtros para Guías DIY */}
      <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap', marginBottom: '1rem' }}>        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Buscar guía, par de apriete o tarea..."
          style={{ ...inputStyle, flex: '1 1 220px' }}
        />
        <select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          style={{ ...inputStyle, width: 'auto', maxWidth: '100%', paddingRight: '2.5rem' }}
        >
          <option value="Todas">Todas las categorías</option>
          {categoriesList.map(c => (
            <option key={c} value={c}>{c}</option>
          ))}
        </select>
      </div>

      {/* Lista de manuales y guías - muestra todos los tipos con badges */}
      <div className="card" style={{ padding: 0, overflowX: 'auto' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
          <thead>
            <tr style={{ borderBottom: '1px solid var(--color-card-border)' }}>
              <th style={{ padding: '0.75rem', fontSize: '0.8rem', color: 'var(--color-text-secondary)' }}>Tipo</th>
              <th style={{ padding: '0.75rem', fontSize: '0.8rem', color: 'var(--color-text-secondary)' }}>Título</th>
              <th style={{ padding: '0.75rem', fontSize: '0.8rem', color: 'var(--color-text-secondary)' }}>Moto</th>
              <th style={{ padding: '0.75rem', fontSize: '0.8rem', color: 'var(--color-text-secondary)' }}>Categoría</th>
              <th style={{ padding: '0.75rem', fontSize: '0.8rem', color: 'var(--color-text-secondary)', textAlign: 'right' }}>Acciones</th>
            </tr>
          </thead>
          <tbody>
            {sortedManuals.length === 0 ? (
              <tr>
                <td colSpan="5" style={{ padding: '2rem', textAlign: 'center', color: 'var(--color-text-secondary)' }}>
                  {search || categoryFilter !== 'Todas'
                    ? 'No hay manuales que coincidan con el filtro.'
                    : 'No hay manuales registrados. Crea tu primer manual o guía de mantenimiento.'}
                </td>
              </tr>
            ) : (
              sortedManuals.map((manual) => {
                const moto = motos.find((m) => String(m.id) === String(manual.motoId));
                const motoName = moto ? formatMotoName(moto) : 'Sin moto';
                const typeBadge = {
                  owner: 'Manual Oficial',
                  workshop: 'Manual Taller',
                  diy: 'Guía DIY'
                }[manual.manualType] || 'Manual';
                const typeColor = {
                  owner: 'var(--color-primary)',
                  workshop: 'var(--color-secondary)',
                  diy: 'transparent'
                }[manual.manualType] || 'var(--color-text-secondary)';

                const typeTextColor = manual.manualType === 'diy' ? 'var(--color-secondary)' : 'white';
                const typeBorder = manual.manualType === 'diy' ? '1px solid var(--color-secondary)' : 'none';

                const stepsCount = manual.steps?.length || 0;
                const doneCount = (manual.steps || []).filter(s => s.done).length;
                const hasProgress = manual.manualType === 'diy' && stepsCount > 0;

                return (
                  <tr key={manual.id} style={{ borderBottom: '1px solid var(--color-card-border)' }}>
                    <td style={{ padding: '0.75rem' }}>
                      <span style={{ 
                        display: 'inline-block', 
                        padding: '0.2rem 0.5rem', 
                        borderRadius: '4px', 
                        fontSize: '0.7rem', 
                        fontWeight: 600, 
                        color: typeTextColor,
                        backgroundColor: typeColor,
                        border: typeBorder
                      }}>{typeBadge}</span>
                    </td>
                    <td style={{ padding: '0.75rem' }}>
                      <div style={{ fontWeight: 600, color: 'var(--color-text-primary)' }}>{manual.title}</div>
                      {hasProgress && (
                        <div style={{ fontSize: '0.75rem', color: 'var(--color-text-secondary)' }}>
                          {doneCount} / {stepsCount} pasos
                        </div>
                      )}
                    </td>
                    <td style={{ padding: '0.75rem', fontSize: '0.85rem', color: 'var(--color-text-secondary)' }}>{motoName}</td>
                    <td style={{ padding: '0.75rem', fontSize: '0.85rem', color: 'var(--color-text-secondary)' }}>{manual.category || 'General'}</td>
                    <td style={{ padding: '0.75rem', textAlign: 'right' }}>
                      <div style={{ display: 'flex', gap: '0.5rem', justifyContent: 'flex-end' }}>
                        <button type="button" className="btn btn-primary btn-sm" onClick={() => loadManualFull(manual.id).then(full => setViewingManual(full))}>Abrir</button>
                        <button type="button" className="btn btn-secondary btn-sm" onClick={() => { setEditingManual(manual); setShowForm(true); }}>
                          <EditIcon width={14} height={14} />
                        </button>
                        <button type="button" className="btn btn-secondary btn-sm" onClick={() => handleDelete(manual.id)}>
                          <TrashIcon width={14} height={14} />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Modal visor */}
      <ManualViewerModal
        manual={viewingManual}
        motoName={activeMotoName}
        onClose={() => setViewingManual(null)}
        onToggleStep={handleToggleStep}
        onResetSteps={handleResetSteps}
        onRegisterMaintenance={handleRegisterMaintenance}
      />
    </div>
  )
}
