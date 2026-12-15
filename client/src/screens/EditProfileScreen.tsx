import { Profile, ProfileProps } from "./ProfileScreen";

// The existing edit route reuses the workspace so mobile navigation remains intact.
export function EditProfile(props: ProfileProps) {
  return <Profile {...props} editing />;
}
