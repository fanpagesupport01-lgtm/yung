import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { LoginSuccess } from "@/components/login-success";

export default async function LoginSuccessPage() {
  const supabase = await createSupabaseServerClient();
  const { data: authData, error: authError } = await supabase.auth.getUser();
  if (authError || !authData.user) redirect("/login");

  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", authData.user.id)
    .maybeSingle();
  if (profileError) redirect("/login?error=profile");

  return <LoginSuccess destination={profile?.role === "admin" ? "/admin" : "/dashboard"} />;
}
