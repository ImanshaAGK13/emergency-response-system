import { ModulePlaceholder } from '../../components/ModulePlaceholder';

export function LogsAdvisoriesPage() {
  return (
    <ModulePlaceholder
      title="Logs & Advisories"
      memberLabel="Member 7"
      entityName="IncidentLogs & Advisories"
      branchName="feat/member7-logs"
      endpointHint="/api/logs/* & /api/advisories/*"
      frontendPath="frontend/src/modules/member7-logs/"
    />
  );
}
