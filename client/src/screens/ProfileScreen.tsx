import { useState } from "react";
import { View } from "react-native";
import { AccountSidebar } from "../components/profile/AccountSidebar";
import {
  AccountSection,
  accountSections,
} from "../components/profile/accountSections";
import { ProfileHeader } from "../components/profile/ProfileHeader";
import { ProfileSettingsForm } from "../components/profile/ProfileSettingsForm";
import { useLayout } from "../hooks/useLayout";
import { s } from "../theme/styles";
import { color } from "../theme/tokens";
import { User } from "../types/models";
import { Navigate } from "../types/navigation";

export interface ProfileProps {
  user: User;
  token: string;
  onUser: (user: User) => void;
  go: Navigate;
  logout: () => void;
  section: AccountSection;
  selectSection: (section: AccountSection) => void;
}

// Desktop: one account workspace with a persistent navigation rail.
// Mobile and tablet: a compact account hub opens individual settings screens.
export function Profile({
  user,
  token,
  onUser,
  go,
  logout,
  section,
  selectSection,
  editing = false,
}: ProfileProps & { editing?: boolean }) {
  const { wide, width } = useLayout();
  const [busy, setBusy] = useState(false);
  // Switch settings inline on wide layouts and open the edit route on compact screens.
  const openSection = (next: AccountSection) => {
    if (busy) return;
    selectSection(next);
    if (!wide) go("edit-profile");
  };
  // Reuse account navigation in both the desktop workspace and mobile account hub.
  const sidebar = (
    <AccountSidebar
      user={user}
      section={section}
      select={openSection}
      go={go}
      logout={logout}
      compact={wide}
      busy={busy}
    />
  );
  // Pass the current section and saved profile into the shared settings form.
  const form = (
    <ProfileSettingsForm
      key={user.id + ":" + section}
      section={section}
      user={user}
      token={token}
      onUser={onUser}
      onDone={() => {
        if (!wide) go("profile");
      }}
      onBusyChange={setBusy}
      wide={wide}
    />
  );

  return (
    <View
      testID="account-workspace"
      style={[
        s.container,
        s.section,
        {
          flexGrow: 1,
          paddingHorizontal: width < 380 ? 14 : 24,
          paddingVertical: wide ? 36 : 24,
          backgroundColor: color.paper,
        },
      ]}
    >
      {wide ? (
        // A flat two-column workspace, with a divider rather than an enclosing card.
        <View style={{ flexDirection: "row", flex: 1, minHeight: 490 }}>
          <View
            style={{
              width: 246,
              paddingRight: 18,
              borderRightWidth: 1,
              borderColor: color.border,
            }}
          >
            {sidebar}
          </View>
          <View
            style={{
              flex: 1,
              minWidth: 0,
              paddingLeft: width >= 1100 ? 36 : 26,
            }}
          >
            {form}
          </View>
        </View>
      ) : editing ? (
        // The mobile settings route keeps its back button and section-specific title.
        <View style={{ gap: 20 }}>
          <ProfileHeader
            title={accountSections[section].title}
            back={() => {
              if (!busy) go("profile");
            }}
            disabled={busy}
          />
          {form}
        </View>
      ) : (
        // Start with the user's identity and account details, without a duplicate title.
        sidebar
      )}
    </View>
  );
}
