import { forwardRef, useImperativeHandle, useCallback } from "react";
import type { AnimatedIconHandle, AnimatedIconProps } from "./types";
import { scaledStrokeWidth } from "./types";
import { motion } from "motion/react";
import { useBeat } from "./beat";

/**
 * Writing's quill (the owner, 18 Dec: "icon like that for writing page", a feather pen drawn in one bold outline).
 * The shape is lucide's Feather (ISC); pointed at, the quill dips and writes a short stroke of ink under its nib.
 */
const QuillIcon = forwardRef<AnimatedIconHandle, AnimatedIconProps>(
  ({ size = 24, color = "currentColor", strokeWidth = 2, className = "" }, ref) => {
    const [scope, animate] = useBeat(0.24);

    const start = useCallback(async () => {
      await animate(".quill", { rotate: [0, -8, 4, 0], x: [0, -1, 1, 0], y: [0, 1, 0, 0] }, { duration: 0.35, ease: "easeInOut" });
      await animate(".quill-ink", { pathLength: [0, 1], opacity: [0, 1] }, { duration: 0.25, ease: "easeOut" });
      animate(".quill-ink", { pathLength: 0, opacity: 0 }, { duration: 0.2, ease: "easeIn" });
    }, [animate]);

    const stop = useCallback(() => {
      animate(".quill", { rotate: 0, x: 0, y: 0 }, { duration: 0.2, ease: "easeInOut" });
      animate(".quill-ink", { pathLength: 0, opacity: 0 }, { duration: 0.15 });
    }, [animate]);

    useImperativeHandle(ref, () => ({ startAnimation: start, stopAnimation: stop }));

    return (
      <motion.svg
        ref={scope}
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill="none"
        stroke={color}
        strokeWidth={scaledStrokeWidth(strokeWidth, 24)}
        strokeLinecap="round"
        strokeLinejoin="round"
        className={`cursor-pointer ${className}`}
        style={{ overflow: "visible" }}
        onHoverStart={start}
        onHoverEnd={stop}
      >
        <motion.g className="quill" style={{ transformOrigin: "2px 22px" }}>
          <path d="M14.086 18.412A2 2 0 0112.67 19H5v-7.672a2 2 0 01.586-1.414L11.75 3.75a6 6 0 118.49 8.49z" />
          <path d="M16 8 2 22" />
          <path d="M17.488 15H9" />
        </motion.g>
        <motion.path className="quill-ink" d="M3 22.5h5" initial={{ pathLength: 0, opacity: 0 }} />
      </motion.svg>
    );
  },
);

QuillIcon.displayName = "QuillIcon";
export default QuillIcon;
