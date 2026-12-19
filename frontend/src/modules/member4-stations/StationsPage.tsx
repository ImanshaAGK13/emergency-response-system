import { ModulePlaceholder } from '../../components/ModulePlaceholder';

export function StationsPage() {
  return (
    <ModulePlaceholder
      title="Stations Directory"
      memberLabel="Member 4"
      entityName="Stations"
      branchName="feat/member4-stations"
      endpointHint="/api/stations/*"
      frontendPath="frontend/src/modules/member4-stations/"
    />
  );
}
