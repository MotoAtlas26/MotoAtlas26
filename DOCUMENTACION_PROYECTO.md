# 🏍️ Documentación Técnica y Funcional — MotoAtlas26

## 1. 📌 Resumen del Proyecto
**MotoAtlas26** (también conocido como *MotoLog*) es una aplicación web progresiva (**PWA**) diseñada para la gestión integral de motocicletas y la visualización/análisis de rutas GPX. 

La aplicación permite a los motociclistas llevar un control exhaustivo de su garaje: registros de mantenimiento, reglajes de suspensión, digitalización y parseo automático de facturas, almacenamiento de documentación oficial (Guantera Digital), manuales de taller y un visor de mapas interactivo para tracks GPX.

## 2. 🏛️ Arquitectura y Filosofía: *Local-First + Private Sync*
1. **Local-First (Privacidad Total):** Todos los datos residen y se procesan exclusivamente en el dispositivo del usuario (**IndexedDB**). No hay servidores centrales.
2. **Sincronización Privada:** Sincronización opcional mediante Google Drive (`drive.file`).
3. **PWA:** Instalable, funcional offline y soporte mediante Service Worker.

## 3. 🛠️ Stack Tecnológico
* **Frontend:** React 18, Vite 5, React Router DOM v6, Tailwind CSS 3.
* **Persistencia:** Dexie.js v4 (IndexedDB) con esquemas versionados.
* **Cartografía:** Leaflet 1.9 & React-Leaflet v4.
* **IA/Procesamiento:** PDF.js (parseo de facturas), `@imgly/background-removal` (IA local para imágenes).
* **Despliegue:** GitHub Pages.

## 4. 🧩 Módulos Principales
* **Mi Garaje:** Gestión multivehículo y recordatorios (ITV, seguro).
* **Mantenimientos:** Histórico, costes y reglajes de suspensión.
* **Facturas:** Digitalización y extracción de datos.
* **Guantera Digital:** Documentación y manuales.
* **Rutas:** Análisis de tracks GPX (altimetría, distancia).

## 5. 🔄 Dinámica de Desarrollo
### Comandos de Scripts (`package.json`)
* `npm run dev`: Servidor de desarrollo.
* `npm run build`: Compilación de producción.
* `npm run graph:generate`: Regenera el contexto estructural (`PROJECT_CONTEXT.md`).
* `npm run deploy`: Despliegue a GitHub Pages.

### Flujo de Trabajo
1. **Desarrollo:** `npm run dev`
2. **Validación:** `npm run build`
3. **Control de código:** `git add .` -> `git commit` -> `git push`
4. **Publicación:** `npm run deploy`
