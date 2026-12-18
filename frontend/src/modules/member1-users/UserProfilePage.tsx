import { ModulePlaceholder } from '../../components/ModulePlaceholder';

export function UserProfilePage() {
  return (
    <ModulePlaceholder
      title="User Profile"
      memberLabel="Member 1"
      entityName="Operator Profile"
      branchName="feat/member1-users"
      endpointHint="/api/auth/me"
      frontendPath="frontend/src/modules/member1-users/"
    />
  );
}
