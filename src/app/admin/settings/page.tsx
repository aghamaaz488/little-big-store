import type { Metadata } from "next";
import { AdminPage } from "@/components/admin/shell";
import { SettingsForm } from "@/components/admin/settings-form";
import { adminRepo as repo } from "@/lib/repositories";
import { getAdminAccountInfo } from "@/lib/services/local-auth";

export const metadata: Metadata = {
  title: "Settings",
};

export default async function AdminSettingsPage() {
  const settings = await repo.settings.get();
  const account = getAdminAccountInfo();

  return (
    <AdminPage
      title="Settings"
      description="Manage your store details, delivery rules, returns policy, WhatsApp contact, payment methods, and admin login credentials."
    >
      <SettingsForm
        initialSettings={settings}
        account={{
          email: account.email,
          displayName: account.displayName,
          usingDefaultPassword: account.usingDefaultPassword,
        }}
      />
    </AdminPage>
  );
}
