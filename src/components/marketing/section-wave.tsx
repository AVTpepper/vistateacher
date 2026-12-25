export function SectionWave({ className }: { className: string }) {
  return (
    <svg
      aria-hidden="true"
      className={`-my-px block h-[clamp(2rem,5vw,5rem)] w-full fill-current ${className}`}
      viewBox="0 0 1440 80"
      preserveAspectRatio="none"
    >
      <path d="M0 48Q270 -24 714 34T1440 18V80H0Z" />
    </svg>
  );
}
