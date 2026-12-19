import { ModulePlaceholder } from '../../components/ModulePlaceholder';

export function DispatchConsolePage() {
  return (
    <ModulePlaceholder
      title="Dispatch Console"
      memberLabel="Member 5"
      entityName="Dispatches"
      branchName="feat/member5-dispatches"
      endpointHint="/api/dispatches/*"
      frontendPath="frontend/src/modules/member5-dispatches/"
    />
  );
}
