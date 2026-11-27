import type { LucideIcon, LucideProps } from "lucide-react"
import { forwardRef } from "react"

export const AppLogo: LucideIcon = forwardRef<SVGSVGElement, LucideProps>((props, ref) => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    viewBox="0 0 64 64"
    width="64"
    height="64"
    fill="none"
    role="img"
    aria-label="Lore logo"
    ref={ref}
    {...props}
  >
    <defs>
      <linearGradient
        id="lore-mark-bg"
        x1="0"
        y1="0"
        x2="64"
        y2="64"
        gradientUnits="userSpaceOnUse"
      >
        <stop stopColor="#4F46E5" />
        <stop offset="1" stopColor="#0EA5E9" />
      </linearGradient>
    </defs>

    <rect width="64" height="64" rx="16" fill="url(#lore-mark-bg)" />

    {/* Retrieval route: down, then across to the endpoint node. */}
    <path
      d="M20 16V44H44"
      fill="none"
      stroke="#FFFFFF"
      strokeWidth="6"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    {/* Endpoint node: white disc with a sky core. */}
    <circle cx="44" cy="44" r="6" fill="#FFFFFF" />
    <circle cx="44" cy="44" r="2.5" fill="#0EA5E9" />
  </svg>
))
