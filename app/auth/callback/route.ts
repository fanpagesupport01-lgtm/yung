import { NextResponse, type NextRequest } from "next/server";
import { createServerClient, type CookieOptions } from "@supabase/ssr";

export async function GET(request: NextRequest) {
  const cookiesToSet: { name: string; value: string; options: CookieOptions }[] = [];
  const code = request.nextUrl.searchParams.get("code");
  const next = request.nextUrl.searchParams.get("next");
  if (!code) return NextResponse.redirect(new URL("/login?error=verification", request.url));

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll: () => request.cookies.getAll(),
        setAll: (cookies: { name: string; value: string; options: CookieOptions }[]) => {
          cookiesToSet.push(...cookies);
        },
      },
    },
  );
  const { data, error } = await supabase.auth.exchangeCodeForSession(code);
  if (error || !data.user) return NextResponse.redirect(new URL("/login?error=verification", request.url));

  if (next === "/reset-password") {
    const response = NextResponse.redirect(new URL("/reset-password", request.url));
    cookiesToSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
    return response;
  }

  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", data.user.id)
    .maybeSingle();
  const destination = profileError ? "/login?error=profile" : profile?.role === "admin" ? "/admin" : "/dashboard";
  const redirectPath = destination.startsWith("/login?")
    ? destination
    : `/login-success?next=${encodeURIComponent(destination)}`;
  const response = NextResponse.redirect(new URL(redirectPath, request.url));
  cookiesToSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
  return response;
}
