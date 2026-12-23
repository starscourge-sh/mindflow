import { forwardRef } from "react"
import type { LucideProps } from "lucide-react"

/** A picture on its card, a leaning strip of tape over its top edge (straight, it read as a clipboard): “Taped print”, drawn on lucide's own grid and stroke. */
export const TapedPrint = forwardRef<SVGSVGElement, LucideProps>(({ size = 24, strokeWidth = 2, absoluteStrokeWidth: _, ...props }, ref) => (
  <svg ref={ref} width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" aria-hidden {...props}>
    <path d="M7.4 6H5a1 1 0 0 0-1 1v13a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1V7a1 1 0 0 0-1-1h-2.3" />
    <path d="M7.24 4.41 16.1 2.85l.66 3.74L7.9 8.15z" />
    <path d="m4 18 4.2-4.2a1.4 1.4 0 0 1 2 0l3.6 3.6 1.5-1.5a1.4 1.4 0 0 1 2 0L20 18.6" />
  </svg>
))
TapedPrint.displayName = "TapedPrint"
