"use client";

import { AnimatePresence, motion } from "framer-motion";
import { KeyRound } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { BrandMark } from "@/components/brand/brand-mark";
import { loginStudentAction } from "@/server/actions/student-auth";

type Mode = "login" | "help";

export function StudentWelcome() {
  const router = useRouter();
  const [mode, setMode] = useState<Mode>("login");
  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const cleanCode = code.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 8);

  const enter = async (event: React.FormEvent) => {
    event.preventDefault();
    if (busy) return;
    if (cleanCode.length < 4) {
      setError("Escribe tu código de alumno (4 a 8 caracteres).");
      return;
    }
    setBusy(true);
    setError(null);

    const result = await loginStudentAction({ name, code: cleanCode });
    if (!result.ok) {
      setError(result.error);
      setBusy(false);
      return;
    }

    router.refresh();
  };

  return (
    <div className="space-y-7 pb-10">
      <header className="pt-8 text-center">
        <div className="mx-auto grid h-20 w-20 place-items-center rounded-full border border-[#E2E8F0] bg-white shadow-[0_10px_30px_rgba(15,23,42,0.06)]">
          <BrandMark size={52} priority className="rounded-full" />
        </div>

        <h1 className="mt-5 font-display text-[30px] font-bold leading-tight tracking-[-0.03em] text-[#0F172A]">
          Bienvenido a Leo Academy
        </h1>
      </header>

      <section className="rounded-3xl border border-[#E2E8F0] bg-white p-6 shadow-[0_10px_30px_rgba(15,23,42,0.06)]">
        <AnimatePresence mode="wait" initial={false}>
          {mode === "help" ? (
            <motion.div
              key="help"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              className="space-y-4 text-center"
            >
              <span className="mx-auto grid h-12 w-12 place-items-center rounded-full bg-[#EAF1FF] text-[#2563EB]">
                <KeyRound size={20} />
              </span>
              <h2 className="font-display text-xl font-bold text-[#0F172A]">
                Pide tu código a tu profe
              </h2>
              <p className="mx-auto max-w-[260px] text-[13px] leading-relaxed text-[#5B6B82]">
                Tu profesor crea tu perfil y te entrega tu código de alumno para entrar.
              </p>
              <button
                type="button"
                onClick={() => {
                  setMode("login");
                  setError(null);
                }}
                className="neu-button neu-button--primary w-full"
              >
                Ya tengo código
              </button>
            </motion.div>
          ) : (
            <motion.form
              key="login"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              onSubmit={enter}
              className="space-y-4"
            >
              <label className="block">
                <span className="mb-1.5 block text-[12px] font-medium text-[#5B6B82]">
                  Nombre
                </span>
                <input
                  className="neu-input rounded-2xl"
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  placeholder="Tu nombre"
                  minLength={2}
                  maxLength={80}
                  autoComplete="name"
                  required
                />
              </label>

              <label className="block">
                <span className="mb-1.5 block text-[12px] font-medium text-[#5B6B82]">
                  Código de alumno
                </span>
                <input
                  className="neu-input rounded-2xl font-semibold uppercase tracking-[0.14em]"
                  value={cleanCode}
                  onChange={(event) => setCode(event.target.value)}
                  placeholder="K7M4"
                  minLength={4}
                  maxLength={8}
                  autoCapitalize="characters"
                  autoComplete="one-time-code"
                  required
                />
              </label>

              {error && (
                <p className="rounded-2xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-[12px] font-medium text-red-700">
                  {error}
                </p>
              )}

              <button
                type="submit"
                disabled={busy}
                className="neu-button neu-button--primary w-full disabled:opacity-50"
              >
                {busy ? "Entrando…" : "Entrar"}
              </button>
            </motion.form>
          )}
        </AnimatePresence>
      </section>

      <div className="flex items-center justify-center gap-5 text-[12px]">
        <Link
          href="/profesor"
          className="font-medium text-[#5B6B82] transition-colors hover:text-[#0F172A]"
        >
          ¿Eres profesor?
        </Link>
        <span aria-hidden className="h-3 w-px bg-[#CBD5E1]" />
        <button
          type="button"
          onClick={() => {
            setMode(mode === "login" ? "help" : "login");
            setError(null);
          }}
          className="font-medium text-[#2563EB] transition-colors hover:text-[#1D4ED8]"
        >
          {mode === "login" ? "¿Primer día?" : "Ya tengo código"}
        </button>
      </div>
    </div>
  );
}
