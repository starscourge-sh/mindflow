import { forwardRef, useImperativeHandle, useCallback } from "react";
import type { AnimatedIconHandle, AnimatedIconProps } from "./types";
import { motion } from "motion/react";
import { useBeat } from "./beat";

/** A tag, the one sign for it everywhere: Lucide's own drawing, swinging a little from its hole when pointed at. */
const TagIcon = forwardRef<AnimatedIconHandle, AnimatedIconProps>(
  ({ size = 24, color = "currentColor", strokeWidth = 2, className = "" }, ref) => {
    const [scope, animate] = useBeat(0.62);

    const start = useCallback(async () => {
      animate(".swing", { rotate: [0, 12, -7, 3, 0] }, { duration: 0.6, ease: "easeInOut" });
    }, [animate]);
    const stop = useCallback(async () => {
      animate(".swing", { rotate: 0 }, { duration: 0.25, ease: "easeInOut" });
    }, [animate]);
    useImperativeHandle(ref, () => ({ startAnimation: start, stopAnimation: stop }));

    return (
      <motion.svg ref={scope} xmlns="http://www.w3.org/2000/svg" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color}
        strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" className={`cursor-pointer ${className}`} onHoverStart={start} onHoverEnd={stop}>
        <motion.g className="swing" style={{ transformBox: "view-box", transformOrigin: "7.5px 7.5px" }}>
          <path d="M12.586 2.586A2 2 0 0 0 11.172 2H4a2 2 0 0 0-2 2v7.172a2 2 0 0 0 .586 1.414l8.704 8.704a2.426 2.426 0 0 0 3.42 0l6.58-6.58a2.426 2.426 0 0 0 0-3.42z" />
          <circle cx="7.5" cy="7.5" r=".5" fill="currentColor" />
        </motion.g>
      </motion.svg>
    );
  },
);

TagIcon.displayName = "TagIcon";
export default TagIcon;
