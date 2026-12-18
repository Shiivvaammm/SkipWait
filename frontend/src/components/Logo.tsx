interface LogoProps {
  dark?: boolean;
  size?: "sm" | "md" | "lg";
}

export function Logo({ dark = false, size = "md" }: LogoProps) {
  const iconSize = size === "sm" ? "h-7 w-7" : size === "lg" ? "h-10 w-10" : "h-8 w-8";
  const textSize = size === "sm" ? "text-lg" : size === "lg" ? "text-2xl" : "text-xl";

  return (
    <span className="inline-flex items-center gap-2.5 select-none">
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 64 64"
        fill="none"
        className={iconSize}
        aria-hidden="true"
      >
        <rect width="64" height="64" rx="16" fill="#4F46E5" />
        <rect x="14" y="14" width="14" height="14" rx="3" stroke="white" strokeWidth="3.5" />
        <rect x="14" y="36" width="14" height="14" rx="3" stroke="white" strokeWidth="3.5" />
        <rect x="36" y="14" width="14" height="14" rx="3" stroke="white" strokeWidth="3.5" />
        <path
          d="M37 43h12m0 0-5-5m5 5-5 5"
          stroke="#34D399"
          strokeWidth="4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
      <span
        className={`${textSize} font-extrabold tracking-tight ${
          dark ? "text-white" : "text-slate-900"
        }`}
      >
        Skip<span className="text-indigo-600">Wait</span>
      </span>
    </span>
  );
}