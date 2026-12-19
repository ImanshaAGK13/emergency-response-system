import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAegis } from '../context/AegisContext';
import { AppIcon } from './AppIcon';

interface CommandPaletteProps {
  open: boolean;
  onClose: () => void;
}

interface PaletteItem {
  id: string;
  group: 'Module' | 'Incident' | 'Unit' | 'Station';
  title: string;
  subtitle: string;
  icon: string;
  to: string;
}

const MODULE_ITEMS: PaletteItem[] = [
  { id: 'mod-dispatch', group: 'Module', title: 'Dispatch Console (Member 5)', subtitle: 'Assign units & track 5-stage missions', icon: 'hub', to: '/dispatch' },
  { id: 'mod-incidents', group: 'Module', title: 'Incidents Dashboard (Member 2)', subtitle: 'Manage active incidents & triage queue', icon: 'emergency', to: '/incidents' },
  { id: 'mod-units', group: 'Module', title: 'Response Units (Member 3)', subtitle: 'Fleet roster, callsigns & availability', icon: 'local_shipping', to: '/units' },
  { id: 'mod-stations', group: 'Module', title: 'Stations Directory (Member 4)', subtitle: 'Precincts, trauma hospitals & bases', icon: 'apartment', to: '/stations' },
  { id: 'mod-casualties', group: 'Module', title: 'Casualties & Triage (Member 6)', subtitle: 'Patient tracking & care progression', icon: 'medical_services', to: '/casualties' },
  { id: 'mod-logs', group: 'Module', title: 'Logs & Advisories (Member 7)', subtitle: 'Timeline audit & safety broadcasts', icon: 'timeline', to: '/logs' },
  { id: 'mod-map', group: 'Module', title: 'Live Tactical GIS Map', subtitle: 'Interactive Leaflet GIS map & dispatch vectors', icon: 'my_location', to: '/map' },
  { id: 'mod-zones', group: 'Module', title: 'Zone & Sector Overview', subtitle: 'Sector coverage & station pairings', icon: 'map', to: '/zones' },
  { id: 'mod-reports', group: 'Module', title: 'Reports & Audit History', subtitle: 'Operational analytics & CSV export', icon: 'fact_check', to: '/reports' },
  { id: 'mod-users', group: 'Module', title: 'Users & Auth (Member 1)', subtitle: 'Operator directory & RBAC permissions', icon: 'manage_accounts', to: '/users' },
  { id: 'mod-portal', group: 'Module', title: '24/7 Public SOS Portal', subtitle: 'Citizen emergency intake & tracker', icon: 'support_agent', to: '/portal' },
];

export function CommandPalette({ open, onClose }: CommandPaletteProps) {
  const { incidents, units, stations } = useAegis();
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      window.setTimeout(() => inputRef.current?.focus(), 20);
    }
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    const incidentItems: PaletteItem[] = incidents
      .filter((i) => !i.archived)
      .slice(0, 12)
      .map((i) => ({
        id: `inc-${i.id}`,
        group: 'Incident',
        title: `${i.id} · ${i.title}`,
        subtitle: `${i.service} · ${i.severity} · ${i.location}`,
        icon: 'emergency',
        to: `/incidents/${i.id}`,
      }));

    const unitItems: PaletteItem[] = units.slice(0, 10).map((u) => ({
      id: `unit-${u.code}`,
      group: 'Unit',
      title: `${u.code} · ${u.vehicle}`,
      subtitle: `${u.availability} · ${u.stationName}`,
      icon: 'local_shipping',
      to: '/units',
    }));

    const stationItems: PaletteItem[] = stations.slice(0, 8).map((s) => ({
      id: `stn-${s.id}`,
      group: 'Station',
      title: s.name,
      subtitle: `${s.service} · ${s.zone}`,
      icon: 'apartment',
      to: '/stations',
    }));

    const all = [...MODULE_ITEMS, ...incidentItems, ...unitItems, ...stationItems];
    if (!q) return all.slice(0, 10);
    return all
      .filter(
        (item) =>
          item.title.toLowerCase().includes(q) ||
          item.subtitle.toLowerCase().includes(q) ||
          item.group.toLowerCase().includes(q)
      )
      .slice(0, 12);
  }, [incidents, query, stations, units]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Global command search"
      onClick={onClose}
      className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-start justify-center pt-[6vh] sm:pt-[12vh] px-3 sm:px-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-xl rounded-xl bg-surface-container/95 backdrop-blur-xl border border-outline-variant border-t-2 border-t-primary shadow-2xl overflow-hidden cmd-toast-enter"
      >
        <div className="flex items-center gap-3 px-4 py-3 border-b border-outline">
          <AppIcon name="search" className="text-[18px] text-on-surface-variant" />
          <input
            ref={inputRef}
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && results[0]) {
                navigate(results[0].to);
                setQuery('');
                onClose();
              }
            }}
            placeholder="Jump to module, incident ID (INC-0412), unit, or station..."
            className="w-full bg-transparent border-0 p-0 text-on-surface placeholder-on-surface-variant font-body text-body-md focus:ring-0"
          />
          <kbd className="px-2 py-0.5 rounded-sm bg-surface-container-highest border border-outline-variant font-label tabular-nums text-[11px] text-on-surface-variant">
            ESC
          </kbd>
        </div>

        <ul className="max-h-[65dvh] sm:max-h-80 overflow-y-auto divide-y divide-outline/50">
          {results.map((item) => (
            <li key={item.id}>
              <button
                type="button"
                onClick={() => {
                  navigate(item.to);
                  setQuery('');
                  onClose();
                }}
                className="w-full px-4 py-2.5 flex items-center justify-between gap-3 hover:bg-surface-container-high text-left cursor-pointer transition-colors"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span className="w-8 h-8 rounded-sm bg-surface-container-low border border-outline flex items-center justify-center text-on-surface-variant shrink-0">
                    <AppIcon name={item.icon} className="text-[16px]" />
                  </span>
                  <div className="min-w-0">
                    <p className="font-title text-title-md text-on-surface truncate">{item.title}</p>
                    <p className="font-body text-body-sm text-on-surface-variant truncate">{item.subtitle}</p>
                  </div>
                </div>
                <span className="px-2 py-0.5 rounded-full bg-surface-container-low border border-outline-variant font-label text-[11px] text-on-surface-variant shrink-0">
                  {item.group}
                </span>
              </button>
            </li>
          ))}
          {results.length === 0 && (
            <li className="px-4 py-8 text-center font-body text-body-sm text-on-surface-variant">
              No matching modules, incidents, units, or stations.
            </li>
          )}
        </ul>
      </div>
    </div>
  );
}
