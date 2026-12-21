import type { Theme } from "@/lib/theme"

/** Three of a theme's colours, side by side. The stylesheet paints them. */
export const Swatch = ({ theme }: { theme: Theme }): React.JSX.Element => (
  <span className={`mf-swatch mf-swatch-${theme}`}>
    <i className="ink-dot" />
    <i className="ink-dot" />
    <i className="ink-dot" />
  </span>
)
