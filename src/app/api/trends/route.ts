import { NextRequest, NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import {
  fetchGoogleTrends,
  normalizeRegionCode,
} from "@/trend-research/google-trends";

// GET /api/trends?geo=ID → daftar topik trending Google Trends (tanpa API key)
export async function GET(req: NextRequest) {
  const supabase = await createSupabaseServerClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const geo = normalizeRegionCode(req.nextUrl.searchParams.get("geo"));
  const { items, error } = await fetchGoogleTrends(geo);

  if (error && items.length === 0) {
    return NextResponse.json({ geo, items: [], error }, { status: 502 });
  }
  return NextResponse.json({ geo, items, error });
}
