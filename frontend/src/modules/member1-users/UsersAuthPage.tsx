import { ModulePlaceholder } from '../../components/ModulePlaceholder';

export function UsersAuthPage() {
  return (
    <ModulePlaceholder
      title="Users & Auth"
      memberLabel="Member 1"
      entityName="Users & RBAC"
      branchName="feat/member1-users"
      endpointHint="/api/users/*"
      frontendPath="frontend/src/modules/member1-users/"
    />
  );
}
