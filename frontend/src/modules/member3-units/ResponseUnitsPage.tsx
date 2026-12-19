import { ModulePlaceholder } from '../../components/ModulePlaceholder';

export function ResponseUnitsPage() {
  return (
    <ModulePlaceholder
      title="Response Units"
      memberLabel="Member 3"
      entityName="ResponseUnits"
      branchName="feat/member3-units"
      endpointHint="/api/units/*"
      frontendPath="frontend/src/modules/member3-units/"
    />
  );
}
