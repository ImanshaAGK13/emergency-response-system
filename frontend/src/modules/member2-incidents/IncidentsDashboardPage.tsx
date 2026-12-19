import { ModulePlaceholder } from '../../components/ModulePlaceholder';

export function IncidentsDashboardPage() {
  return (
    <ModulePlaceholder
      title="Incidents Dashboard"
      memberLabel="Member 2"
      entityName="Incidents"
      branchName="feat/member2-incidents"
      endpointHint="/api/incidents/*"
      frontendPath="frontend/src/modules/member2-incidents/"
    />
  );
}
