"use client";

import { AnimatePresence, motion } from "framer-motion";
import {
  Delete,
  Fingerprint,
  KeyRound,
  LockKeyhole,
  ShieldCheck,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { InlineNotice } from "@/components/shell/neo-toast";
import { verifyTeacherPinAction } from "@/server/actions/teacher";
import { cn } from "@/lib/utils";

type Status = "idle" | "checking" | "error" | "success";

const KEYS = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "bio", "0", "del"];

export function TeacherGate({ configured }: { configured: boolean }) {
  const router = useRouter();
  const [digits, setDigits] = useState("");
  const [status, setStatus] = useState<Status>("idle");
  const [message, setMessage] = useState<string | null>(null);
  const [showHint, setShowHint] = useState(false);
  const statusRef = useRef<Status>("idle");
  const resetTimer = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (resetTimer.current) window.clearTimeout(resetTimer.current);
    };
  }, []);

  const submit = useCallback(
    async (pin: string) => {
      if (statusRef.current === "checking" || statusRef.current === "success") {
        return;
      }
      statusRef.current = "checking";
      setStatus("checking");
      setMessage(null);

      const result = await verifyTeacherPinAction(pin);

      if (result.ok) {
        statusRef.current = "success";
        setStatus("success");
        router.refresh();
        return;
      }

      statusRef.current = "error";
      setStatus("error");
      setMessage(result.error);
      if (typeof navigator !== "undefined" && "vibrate" in navigator) {
        navigator.vibrate?.([18, 40, 18]);
      }
      resetTimer.current = window.setTimeout(() => {
        setDigits("");
        setStatus("idle");
        statusRef.current = "idle";
      }, 1050);
    },
    [router],
  );

  useEffect(() => {
    if (digits.length === 4) void submit(digits);
  }, [digits, submit]);

  const press = (value: string) => {
    if (!configured || statusRef.current === "checking" || statusRef.current === "success") {
      return;
    }
    if (typeof navigator !== "undefined" && "vibrate" in navigator) {
      navigator.vibrate?.(5);
    }
    if (value === "del") {
      setDigits((current) => current.slice(0, -1));
      if (status === "error") {
        setStatus("idle");
        setMessage(null);
        statusRef.current = "idle";
      }
      return;
    }
    if (value === "bio") return;
    setDigits((current) => (current.length < 4 ? current + value : current));
  };

  return (
    <div className="space-y-6">
      <header className="pt-4 text-center">
        <div className="mx-auto mb-4 grid h-20 w-20 place-items-center rounded-full border border-[#E2E8F0] bg-white shadow-[0_10px_30px_rgba(15,23,42,0.06)]">
          <LockKeyhole size={26} strokeWidth={1.7} className="text-[#2563EB]" />
        </div>
        <h1 className="font-display text-[28px] font-bold leading-tight tracking-[-0.02em] text-[#0F172A]">
          Acceso del profesor
        </h1>
        <p className="mt-1.5 text-[13px] text-[#5B6B82]">
          Introduce tu PIN de 4 dígitos.
        </p>
      </header>

      <div className="rounded-3xl border border-[#E2E8F0] bg-white p-5 shadow-[0_10px_30px_rgba(15,23,42,0.06)]">
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#5B6B82]">
            PIN del profesor
          </span>
          <span className="flex items-center gap-1 rounded-full bg-[#EAF1FF] px-2.5 py-0.5 text-[11px] font-semibold text-[#2563EB]">
            <KeyRound size={11} />
            4 dígitos
          </span>
        </div>

        <motion.div
          animate={
            status === "error"
              ? { x: [0, -7, 7, -4, 4, 0] }
              : { x: 0 }
          }
          transition={{ duration: 0.42 }}
          className="mt-4 grid grid-cols-4 gap-2"
        >
          {[0, 1, 2, 3].map((index) => {
            const filled = index < digits.length;
            return (
              <span
                key={index}
                className={cn(
                  "grid h-[56px] place-items-center rounded-2xl border transition-all duration-200",
                  filled
                    ? status === "error"
                      ? "border-red-300 bg-red-50"
                      : "border-[#2563EB] bg-[#EAF1FF]"
                    : "border-[#E2E8F0] bg-[#F5F7FC]",
                  status === "checking" && filled && "animate-dot-pulse",
                )}
              >
                <span
                  className={cn(
                    "h-3 w-3 rounded-full transition-all duration-200",
                    filled
                      ? status === "error"
                        ? "bg-red-500"
                        : "bg-[#2563EB]"
                      : "bg-[#CBD5E1]",
                  )}
                />
              </span>
            );
          })}
        </motion.div>

        <div className="mt-3 min-h-[20px] text-center" aria-live="polite">
          {message ? (
            <p className="text-[12px] font-medium text-red-600">{message}</p>
          ) : status === "checking" ? (
            <p className="text-[12px] font-semibold text-[#2563EB]">
              Verificando…
            </p>
          ) : status === "success" ? (
            <p className="text-[12px] font-semibold text-[#10B981]">
              Bienvenido, profe.
            </p>
          ) : (
            <p className="text-[12px] text-[#5B6B82]">
              Se abre al cuarto dígito.
            </p>
          )}
        </div>

        <div className="mt-2 grid grid-cols-3 gap-2">
          {KEYS.map((key) => {
            if (key === "bio") {
              return (
                <div
                  key={key}
                  aria-hidden
                  className="flex h-[56px] items-center justify-center text-[#CBD5E1]"
                >
                  <Fingerprint size={22} strokeWidth={1.2} />
                </div>
              );
            }
            const isDelete = key === "del";
            return (
              <motion.button
                key={key}
                type="button"
                whileTap={{ scale: 0.94 }}
                onClick={() => press(key)}
                disabled={!configured || status === "checking"}
                aria-label={isDelete ? "Borrar último dígito" : `Dígito ${key}`}
                className={cn(
                  "h-[56px] rounded-2xl border border-[#E2E8F0] bg-[#F5F7FC] text-[22px] font-bold text-[#0F172A] transition-colors hover:bg-[#EAF1FF] active:bg-[#DBEAFE]",
                  isDelete && "text-[#5B6B82]",
                  !configured && "opacity-40",
                )}
              >
                {isDelete ? <Delete size={19} strokeWidth={1.8} /> : key}
              </motion.button>
            );
          })}
        </div>
      </div>

      {!configured && (
        <InlineNotice tone="warning">
          El PIN no está configurado en el servidor. Define{" "}
          <span className="font-semibold">TEACHER_PIN</span> (4 dígitos) y{" "}
          <span className="font-semibold">TEACHER_SESSION_SECRET</span> en las
          variables de entorno.
        </InlineNotice>
      )}

      <div className="text-center">
        <button
          type="button"
          onClick={() => setShowHint((value) => !value)}
          aria-expanded={showHint}
          className="rounded-full px-3 py-2 text-[12px] font-medium text-[#5B6B82] transition-colors hover:text-[#0F172A]"
        >
          ¿Olvidaste tu PIN de Profesor?
        </button>

        <AnimatePresence initial={false}>
          {showHint && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
              className="overflow-hidden"
            >
              <p className="mx-auto mt-2 max-w-[300px] rounded-2xl border border-[#E2E8F0] bg-white px-3.5 py-3 text-[12px] leading-relaxed text-[#5B6B82]">
                Si olvidaste tu PIN de acceso, cámbialo en las variables de
                entorno de tu servidor o contacta al administrador.
              </p>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <div className="flex justify-center">
        <span className="inline-flex items-center gap-1.5 rounded-full border border-[#E2E8F0] bg-white px-3.5 py-1.5 text-[11px] font-medium text-[#5B6B82]">
          <ShieldCheck size={12} className="text-[#10B981]" />
          Verificado en el servidor
        </span>
      </div>
    </div>
  );
}
