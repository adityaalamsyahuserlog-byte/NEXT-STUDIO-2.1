import { createSupabaseServerClient } from "@/lib/supabase/server";
import { LandingPage } from "@/components/landing/LandingPage";

export default async function Home() {
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase.auth.getUser();
  return <LandingPage isLoggedIn={Boolean(data.user)} />;
}
