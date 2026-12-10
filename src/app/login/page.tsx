import type { Metadata } from "next";
import Image from "next/image";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { passwordRecoveryCookie } from "@/lib/supabase/session-cookies";
import type { AuthMode } from "./actions";
import AuthForm from "./AuthForm";
import styles from "./login.module.css";

export const metadata: Metadata = { title: "Autenticação | SYNESIS" };

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ mode?: string; error?: string }>;
}) {
  const { mode, error } = await searchParams;
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const userId = data?.claims.sub;

  if (mode === "update-password") {
    const recovery = (await cookies()).get(passwordRecoveryCookie)?.value;
    if (!userId || recovery !== userId) redirect("/login?mode=forgot-password&error=link");
  } else if (userId) {
    redirect("/dashboard");
  }

  const formMode: AuthMode = mode === "signup" || mode === "forgot-password" || mode === "update-password"
    ? mode
    : "login";

  return (
    <main className={styles.page}>
      <div className={styles.clouds} aria-hidden="true">
        <Image
          src="/images/clouds/hero/top-right-cloud.png"
          alt=""
          width={1881}
          height={836}
          sizes="(max-width: 640px) 66vw, 31.5vw"
          className={styles.topRight}
        />
        <Image
          src="/images/clouds/hero/top-left-cloud.png"
          alt=""
          width={1315}
          height={1197}
          sizes="(max-width: 640px) 44vw, 256px"
          className={styles.leftCloud}
        />
        <Image
          src="/images/clouds/hero/bottom-left-cloud.png"
          alt=""
          width={1654}
          height={951}
          sizes="(max-width: 640px) 86vw, 40vw"
          className={styles.bottomLeft}
        />
      </div>
      <AuthForm key={formMode} mode={formMode} invalidLink={error === "link"} />
    </main>
  );
}
