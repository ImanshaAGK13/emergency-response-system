# Aegis Command — Emergency Services Dispatch Console (ESMS Sim v2.4)

Interactive multi-agency emergency operations frontend built with React, TypeScript, Vite, and Tailwind CSS from the Aegis Command Stitch design system.

## Running Locally

```bash
npm install
npm run dev
```

## Production Build

```bash
npm run build
npm run preview
```

## Implemented Modules

- **Incidents Dashboard** (`/#/incidents`) — KPI strip, agency/severity/search filters, responsive incident table, Compact Tactical Mini-Map widget, quick-detail slide-over drawer, create/edit/delete modals.
- **Incident Detail** (`/#/incidents/:id`) — Full incident overview with Assigned Dispatches, Linked Casualties, and Timeline Logs tabs.
- **Dispatch Console** (`/#/dispatch`) — Split-screen unit assignment form, live stage progression (`Assigned → Accepted → En Route → On Scene → Completed`), cancel confirmation dialog, and WebSocket connection simulation banner.
- **Live Tactical Map** (`/#/map`) — Interactive SVG tactical grid & marine zone map with layer toggles, service/status/search filters, zoom/recenter controls, entity inspector panel, and collapsible live feed.
- **Response Units** (`/#/units`) — Fleet directory with availability filters and add/edit unit modal.
- **Stations Directory** (`/#/stations`) — Operational facilities with capacity bars and add/edit/delete modals.
- **Casualties & Triage Tracker** (`/#/casualties`) — Triage severity tabs and casualty intake modal.
- **Logs & Advisories** (`/#/logs`) — Safety advisory cards, publish advisory modal, and real-time activity timeline.
- **Zone & Sector Overview** (`/#/zones`) — Sector status cards with active incidents, nearby stations, and assigned units.
- **Reports & Audit History** (`/#/reports`) — Summary KPIs, filterable command audit table, and CSV export.
- **Users & Auth** (`/#/users`, `/#/login`, `/#/register`, `/#/profile`) — Operator directory, inline role assignment, active status toggles, demo role quick-fill sign-in, registration, and session profile.
- **Settings** (`/#/settings`) — Simulation alert toggles, table density (`Compact`, `Standard`, `Comfortable`), and simulation data reset.
