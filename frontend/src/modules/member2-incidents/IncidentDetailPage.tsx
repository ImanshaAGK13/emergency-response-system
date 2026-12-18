import { ModulePlaceholder } from '../../components/ModulePlaceholder';

export function IncidentDetailPage() {
  return (
    <ModulePlaceholder
      title="Incident Detail"
      memberLabel="Member 2"
      entityName="Incidents"
      branchName="feat/member2-incidents"
      endpointHint="/api/incidents/:id"
      frontendPath="frontend/src/modules/member2-incidents/"
    />
  );
}
