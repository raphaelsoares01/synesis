import Link from "next/link";

export default function Navbar({ visible }: { visible: boolean }) {
  return (
    <header>
      <nav
        aria-label="Navegação principal"
        className={`fixed inset-x-3 top-3 z-50 mx-auto flex min-h-16 max-w-6xl items-center justify-between gap-2 rounded-3xl border border-primary/20 bg-background px-3 py-2 shadow-sm shadow-primary/10 max-[350px]:flex-col sm:inset-x-6 sm:top-4 sm:px-5 motion-safe:transition-[opacity,translate] motion-safe:duration-500 motion-safe:ease-out ${
          visible
            ? "translate-y-0 opacity-100"
            : "invisible opacity-0 motion-safe:-translate-y-2"
        }`}
      >
        <span className="shrink-0 font-anton text-xl tracking-wide text-foreground sm:text-2xl">
          SYNESIS
        </span>

        <div className="flex items-center gap-2 sm:gap-3">
          <Link
            href="/login"
            className="inline-flex min-h-11 items-center rounded-full border border-primary/40 px-3 text-xs font-semibold text-foreground sm:px-4 sm:text-sm"
          >
            Entrar
          </Link>
          <Link
            href="/login?mode=signup"
            className="inline-flex min-h-11 items-center rounded-full bg-primary px-3 text-xs font-semibold text-black sm:px-5 sm:text-sm"
          >
            Comece gratuitamente
          </Link>
        </div>
      </nav>
    </header>
  );
}
