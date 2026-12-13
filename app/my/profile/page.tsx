import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/supabase/server";
import { ProfileForm } from "@/components/ProfileForm";

export const metadata: Metadata = { title: "プロフィール", robots: { index: false } };

export default async function ProfilePage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/my/profile");
  return (
    <main className="mx-auto max-w-md px-5 py-10">
      <h1 className="font-display mb-8 text-2xl">プロフィール</h1>
      <ProfileForm userId={user.id} initialName={user.name} initialAvatar={user.avatarUrl} />
    </main>
  );
}
