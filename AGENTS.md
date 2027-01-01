# Guía para Agentes IA - MotoAtlas26

Este documento explica cómo obtener contexto estructural del proyecto MotoAtlas26 sin necesidad de analizar todo el código.

## 🗣️ Idioma de las respuestas

Todas las respuestas deben ser en **español**.

## 📋 Archivos de Contexto Generados

El proyecto MotoAtlas26 incluye dos archivos que se generan automáticamente:

| Archivo | Formato | Uso |
|---------|---------|-----|
| `PROJECT_CONTEXT.md` | Markdown | Legible para humanos y agentes, visión general completa |
| `PROJECT_CONTEXT.json` | JSON | Procesable programáticamente, datos estructurados |

## 🔄 Cómo Regenerar el Contexto

```bash
npm run graph:generate
```

Este comando ejecuta `xGrapt/generate-project-graph.js` que analiza la estructura del proyecto y actualiza ambos archivos.

## 📖 Qué Contiene el Contexto

### 1. Estructura de Directorios
Árbol visual de la organización del código fuente.

### 2. Componentes React
Lista de todos los componentes detectados con:
- Nombre del componente
- Archivo fuente
- Exports disponibles

### 3. Rutas (React Router)
Mapa de rutas URL → Componente que se renderiza.

### 4. Contextos y Estado Global
Contextos de React (createContext, Provider) y hooks de estado global.

### 5. Hooks Personalizados
Hooks creados en el proyecto (useGPX, etc.)

### 6. Tipos e Interfaces TypeScript
Interfaces y types exportados (GPXTrack, GPXTrackPoint, UploadResult)

### 7. Dependencias Externas
Paquetes npm utilizados en el proyecto.

### 8. Grafo de Dependencias
Para cada archivo: qué módulos importa y de dónde.

## 🛠️ Reglas de Desarrollo Obligatorias

### 0. Regla de Oro: Edición Quirúrgica y Módulos Cerrados
- **Alcance estricto:** Modifica únicamente los archivos, funciones y líneas directamente necesarios para resolver la petición actual. Prohibido refactorizar, reorganizar o limpiar componentes vecinos no mencionados.
- **Preservación de UI y funcionalidades existentes:** Nunca elimines ni ocultes botones de acción (como `+ Añadir Documento`, `+ Añadir Manual`, `+ Nueva Factura`, `+ Nuevo Mantenimiento`), barras de filtros, campos de formulario, validaciones ni callbacks que ya existan y funcionen, salvo que el usuario pida explícitamente eliminarlos.
- **Ediciones quirúrgicas (no reescrituras completas):** Aplica cambios puntuales sobre el bloque afectado en lugar de reescribir archivos completos desde cero.
- **Auditoría obligatoria con `git diff`:** Antes de dar por terminada cualquier tarea, ejecuta `git diff` para comprobar línea por línea que no se ha borrado por accidente ningún botón, importación, hook o comportamiento previo, y ejecuta `npm run build` para validar la compilación.
- **Módulos cerrados (PROHIBIDO modificar salvo petición explícita del usuario):**
  - `src/components/moto/manuales/` (**Manuales** — cerrado y validado).
  - `src/components/settings/` (**Configuración** y `GoogleDriveSyncCard.jsx` — cerrado y validado).
  - `src/components/moto/documentacion/` (**Documentación** — cerrado y validado).
- **Protección de contrato de datos en módulos cerrados:**
  - Aunque estos módulos estén cerrados, comparten `src/services/db.js`, `src/services/googleDrive.js` y `src/context/AuthContext.jsx`.
  - **Prohibido** renombrar, eliminar o cambiar el tipo de las tablas y campos existentes en `src/services/db.js` usados por **Manuales**, **Configuración** y **Documentación** (`manuales`, `motoDocuments`, `documentTypes`, `talleres`, catálogos de configuración, `_syncMeta`, `motoId`, `syncId`, `driveFileId`, `updatedAt`, `lastSyncedAt` y los adjuntos `Blob`/PDF).
  - Cualquier cambio futuro en `src/services/db.js` debe hacerse exclusivamente mediante una nueva versión incremental (`db.version(siguiente)`) manteniendo intactas todas las tablas y esquemas anteriores.
  - Si se modifica `src/services/db.js`, `src/services/googleDrive.js` o `src/context/AuthContext.jsx`, es obligatorio verificar que **Manuales**, **Configuración** y **Documentación** siguen cargando, filtrando, visualizando PDFs y sincronizando con Drive sin errores antes de cerrar la tarea.

### 1. Persistencia única en Dexie (`src/services/db.js`) y Sincronización Drive
- Todos los datos de negocio y catálogos que alimentan desplegables (motos, talleres/proveedores, categorías, tipos de documento, etc.) deben leerse, crearse, editarse y borrarse exclusivamente en **Dexie** (`import { db } from '.../services/db'`, usando siempre nombres de tabla reales definidos en `src/services/db.js`).
- Prohibido guardar o leer datos de negocio o listas de formularios en `localStorage`. Si se detectan claves heredadas de catálogos en `localStorage`, deben migrarse una sola vez a Dexie (deduplicando por texto normalizado sin distinguir mayúsculas ni espacios) mediante una nueva versión de esquema (`db.version(...)`) y eliminarse después.
- Deduplicar siempre las opciones cargadas en desplegables (por ejemplo, evitar entradas repetidas como `Mantenimiento propio (DIY)`).
- En copias de seguridad de Google Drive (`src/services/googleDrive.js`), mantener separados los metadatos JSON ligeros (con fusión LWW por `syncId` y `updatedAt`) de los binarios pesados (`Blob` / PDFs de manuales y documentos), subiendo estos últimos de forma individual mediante `uploadType=resumable` por bloques de 8 MB (sin el parámetro `supportsAllFeatures=true`).
- Mostrar siempre la fecha de **Última copia** en formato `dd/mm/aa HH:mm` (24 horas).

### 2. Reglas de desplegables `<select>` en formularios de alta
- Aplica a todos los formularios de creación (`MantenimientoForm.jsx` como referencia, `facturas/FormFields.jsx`, `FacturaForm.jsx`, modal `"Añadir Documento"` en `documentacion/` y `manuales/ManualForm.jsx`).
- Al crear un registro nuevo (cuando no se edita uno existente), los `<select>` deben arrancar sin valor preseleccionado (`value=""`) con su placeholder inicial en primer lugar (por ejemplo `<option value="">Selecciona una moto</option>`, `<option value="">Selecciona un tipo</option>`, `<option value="">-- Selecciona taller --</option>`).
- El campo **Moto** debe ser siempre un `<select>` interactivo y habilitado (nunca `disabled`, `readOnly` ni texto fijo aunque solo exista 1 moto).
- Todas las opciones tras el placeholder deben ordenarse alfabéticamente en español con `localeCompare(..., 'es', { sensitivity: 'base' })`.

### 3. Reglas de filtros en listados
- En las barras de filtro de listados (`Documentacion.jsx`, `Facturas.jsx`, `Mantenimiento.jsx`, `Manuales.jsx`), el selector de **Moto** debe aparecer en primer lugar (antes que categoría o tipo), arrancar por defecto en **`Todas las motos`** (`value=""` o `'all'` según el componente) y listar debajo las motos ordenadas alfabéticamente en español.
- Nunca sobrescribir el filtro de moto desde `loadData` o `useEffect` con `selectedMoto.id` ni `motosList[0].id`, ni incluir el estado del filtro en las dependencias de `useCallback` de forma que impida cambiarlo manualmente.

### 4. Cabecera, tema e iconos
- No añadir desplegable de moto en la cabecera superior de `src/components/moto/Moto.jsx` ni modificar `motoModel` / `ThemeContext` al navegar por las pestañas de Mi Garaje.
- Proteger siempre accesos a `MOTO_MODELS` con encadenamiento opcional (`?.fallbackImage`) y respaldo al primer modelo válido de `MOTO_MODELS` (`Object.values(MOTO_MODELS)[0] || {}`).
- Mantener el icono *chevron* SVG visible a la derecha en todos los `<select>` desde `src/index.css`; no sobrescribir `backgroundImage` usando la propiedad abreviada `background` en estilos inline.
- En la tarjeta *"Próximos Vencimientos"*, *"Próxima ITV"* y *"Renovación Seguro"* deben usar exactamente el mismo componente de icono de calendario con idénticas props de tamaño, trazo y estilo.

### 5. Seguridad en callbacks y verificación
- Verificar que las props de cierre/guardado (`onClose`, `onCancel`, `onSave`) coincidan exactamente entre padre e hijo e invocarlas con encadenamiento opcional (`onClose?.()`).
- Ejecutar siempre `npm run build` tras cada cambio para confirmar que compila sin errores.

### 6. Preparación para versión móvil futura (Android / iOS - PWA y Capacitor)
- **Almacenamiento persistente y abstracción de archivos pesados:** solicitar persistencia del almacenamiento (`navigator.storage?.persist?.()`) al arrancar la aplicación para evitar purgas de IndexedDB/Dexie en navegadores móviles, encapsular la lectura/escritura de binarios pesados (`Blob` / PDFs) en un servicio único (por ejemplo `src/services/fileStorage.js`) y liberar siempre con `URL.revokeObjectURL(...)` los enlaces temporales.
- **Navegación y rutas híbridas:** navegar siempre mediante React Router (`useNavigate`, `<Link>`) evitando redirecciones absolutas con `window.location.href = '/...'` y usando `import.meta.env.BASE_URL` para activos estáticos.
- **Aislamiento de autenticación OAuth:** mantener todo el flujo de inicio de sesión y tokens de Google Drive centralizado exclusivamente en `src/context/AuthContext.jsx` y `src/services/googleDrive.js`, sin acoplar llamadas directas a `window.google` dentro de componentes visuales.
- **Diseño táctil y Safe Areas (`mobile-ready`):** utilizar `100dvh` en lugar de `100vh` en contenedores de pantalla completa y modales, respetar `env(safe-area-inset-top)` y `env(safe-area-inset-bottom)` en barras fijas y modales, garantizar un área táctil mínima de `44px` de altura en botones, `<select>` e inputs, y no ocultar acciones esenciales detrás de `:hover`.

## 🚀 Uso Recomendado para Nuevos Agentes

Al iniciar una nueva conversación o cambiar de agente en MotoAtlas26:

1. **Leer `PROJECT_CONTEXT.md`** - Para obtener visión general inmediata de MotoAtlas26
2. **Consultar `PROJECT_CONTEXT.json`** - Si necesitas datos estructurados para scripts de MotoAtlas26
3. **Solo leer archivos específicos** - Cuando necesites detalles de implementación de MotoAtlas26

## 📝 Cuándo Regenerar

Ejecuta `npm run graph:generate` en MotoAtlas26 cuando:
- Añadas/eliminas componentes
- Cambies la estructura de rutas
- Añadas nuevos contextos o hooks
- Modifiques las interfaces TypeScript
- Cambies dependencias principales

## 🔧 Script de Generación

El script está en `xGrapt/generate-project-graph.js`. Utiliza análisis estático con regex para detectar:
- Imports/Exports
- Componentes React (funciones que devuelven JSX)
- Rutas de React Router
- Contextos (createContext, Provider, useHook)
- Tipos TypeScript (interface, type)
- Hooks personalizados (use*)

## ⚠️ Limitaciones

- Detecta componentes por patrones de export + JSX (puede tener falsos positivos/negativos)
- No analiza lógica interna de componentes
- No detecta componentes dinámicos o HOCs complejos
- Archivos .jsx y .tsx duplicados aparecen ambos (es intencional para ver ambos)

---

*Generado automáticamente para MotoAtlas26 - Para actualizar: `npm run graph:generate`*
