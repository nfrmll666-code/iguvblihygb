export function AmbientBackdrop() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 overflow-hidden z-0 select-none"
    >
      {/* Precision engineering blueprint micro-grid */}
      <div
        className="absolute inset-0 opacity-[0.035] dark:opacity-[0.045]"
        style={{
          backgroundImage:
            'linear-gradient(to right, currentColor 1px, transparent 1px), linear-gradient(to bottom, currentColor 1px, transparent 1px)',
          backgroundSize: '32px 32px',
        }}
      />

      {/* GPU-composited metallic steel & heavy-machinery amber light fields */}
      <div className="animate-steel-sweep-a absolute -top-28 -left-24 w-[420px] h-[420px] rounded-full bg-[#E59400]/10 dark:bg-[#F5A623]/12 blur-3xl" />
      <div className="animate-steel-sweep-b absolute top-1/3 -right-28 w-[380px] h-[380px] rounded-full bg-[#334155]/10 dark:bg-[#1E293B]/35 blur-3xl" />
      <div className="animate-steel-sweep-a absolute -bottom-24 left-1/4 w-[340px] h-[340px] rounded-full bg-[#E59400]/8 dark:bg-[#F5A623]/8 blur-3xl" />
    </div>
  );
}
