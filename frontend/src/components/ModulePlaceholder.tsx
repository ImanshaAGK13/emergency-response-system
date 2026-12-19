import { Link } from 'react-router-dom';
import { AppIcon } from './AppIcon';
import { AppShell } from './AppShell';

interface ModulePlaceholderProps {
  title: string;
  memberLabel: string;
  entityName: string;
  branchName: string;
  endpointHint: string;
  frontendPath: string;
}

export function ModulePlaceholder({
  title,
  memberLabel,
  entityName,
  branchName,
  endpointHint,
  frontendPath,
}: ModulePlaceholderProps) {
  return (
    <AppShell title={title}>
      <section className="cmd-card border border-outline rounded p-gutter-xl max-w-2xl mx-auto mt-6 flex flex-col gap-gutter-md">
        <div className="flex items-center gap-3">
          <span className="w-10 h-10 rounded-full bg-primary-container border border-fire/40 flex items-center justify-center text-fire">
            <AppIcon name="construction" className="text-[22px]" />
          </span>
          <div>
            <p className="font-label text-label-sm text-fire uppercase tracking-wider">
              {memberLabel} · {entityName}
            </p>
            <h2 className="font-headline text-headline-md text-on-surface">{title}</h2>
          </div>
        </div>

        <p className="font-body text-body-md text-on-surface-variant">
          This module is reserved for <strong className="text-on-surface">{memberLabel}</strong> on
          branch <code className="font-label text-on-surface">{branchName}</code>. Replace the
          stub in <code className="font-label text-on-surface">{frontendPath}</code> and implement{' '}
          <code className="font-label text-on-surface">{endpointHint}</code> before opening a PR to{' '}
          <code className="font-label text-on-surface">dev</code>.
        </p>

        <div className="flex flex-wrap gap-2 pt-2">
          <Link
            to="/map"
            className="px-4 py-2 rounded-sm bg-primary text-on-primary hover:bg-fire font-label text-label-md"
          >
            Open Live Tactical Map
          </Link>
          <Link
            to="/settings"
            className="px-4 py-2 rounded-sm bg-surface-container-high border border-outline-variant text-on-surface hover:border-fire font-label text-label-md"
          >
            Console Settings
          </Link>
        </div>
      </section>
    </AppShell>
  );
}
