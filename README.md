# ProjectFlow — Frontend Web App

Aplicación web React + TypeScript + Vite + Tailwind CSS para **ProjectFlow** (BackOffice SuperAdmin, Workspace Multi-Tenant, Kanban, Backlog, Sprints, Dependencias, Smart Auto-Assign, Autopilot, Reportes, Auditoría e Integraciones Git).

## Requisitos
- Node.js 20+
- Backend de ProjectFlow corriendo (por defecto en `http://localhost:4000`)

## Configuración rápida
1. Instala dependencias:
   ```bash
   npm install
   ```
2. Copia `.env.example` a `.env` y ajusta `VITE_API_URL` (y `VITE_ADMIN_LOGIN_PATH` si deseas personalizar la ruta del BackOffice):
   ```bash
   cp .env.example .env
   ```
3. Inicia en modo desarrollo:
   ```bash
   npm run dev
   ```
   - App: `http://localhost:5173`

## Scripts
- `npm run dev` — Servidor de desarrollo Vite
- `npm run build` — Verificación TypeScript (`tsc`) + build de producción (`vite build`)
- `npm run preview` — Vista previa local del build de producción
