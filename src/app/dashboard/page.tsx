import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { signOut } from "../login/actions";

export const metadata: Metadata = { title: "Painel | SYNESIS" };

export default async function DashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims.sub) redirect("/login");

  const name = data.claims.user_metadata?.full_name;
  const { error } = await searchParams;

  return (
    <main className="mx-auto grid min-h-svh max-w-2xl place-items-center px-5 py-10 font-sans">
      <section className="w-full rounded-[2rem] border-4 border-white/80 bg-white/60 p-6 shadow-sm sm:p-10">
        <p className="font-bold tracking-wide text-[#373cff]">SYNESIS</p>
        <h1 className="mt-3 text-3xl font-bold text-[#111633]">
          {typeof name === "string" && name.trim() ? `Olá, ${name}!` : "Seu painel"}
        </h1>
        <p className="mt-2 break-words text-[#555b7a]">{data.claims.email}</p>
        {error === "logout" && <p role="alert" className="mt-4 text-red-700">Não foi possível sair. Tente novamente.</p>}
        <form action={signOut} className="mt-6">
          <button className="min-h-11 cursor-pointer rounded-full bg-[#3036f3] px-6 font-semibold text-white hover:bg-[#242ad5]">
            Sair
          </button>
        </form>
      </section>
    </main>
  );
}
