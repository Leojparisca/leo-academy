import { cn } from "@/lib/utils";

export function SectionHeading({
  id,
  index,
  title,
  meta,
  className,
}: {
  id?: string;
  index: string;
  title: string;
  meta?: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex items-end justify-between gap-4", className)}>
      <div className="flex items-center gap-2.5">
        <span className="rounded-full bg-[#EAF1FF] px-2.5 py-0.5 text-[10px] font-bold tabular-nums tracking-[0.04em] text-[#2563EB]">
          {index}
        </span>
        <h2
          id={id}
          className="scroll-mt-28 font-display text-[19px] font-bold leading-none tracking-[-0.01em] text-[#0F172A]"
        >
          {title}
        </h2>
      </div>
      {meta}
    </div>
  );
}
