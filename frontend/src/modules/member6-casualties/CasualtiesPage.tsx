import { ModulePlaceholder } from '../../components/ModulePlaceholder';

export function CasualtiesPage() {
  return (
    <ModulePlaceholder
      title="Casualties & Triage"
      memberLabel="Member 6"
      entityName="Casualties"
      branchName="feat/member6-casualties"
      endpointHint="/api/casualties/*"
      frontendPath="frontend/src/modules/member6-casualties/"
    />
  );
}
