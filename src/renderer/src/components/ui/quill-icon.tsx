import { forwardRef, useImperativeHandle, useCallback } from "react";
import type { AnimatedIconHandle, AnimatedIconProps } from "./types";
import { scaledStrokeWidth } from "./types";
import { motion } from "motion/react";
import { useBeat } from "./beat";

/**
 * Writing's quill, drawn for the app (the owner, 18 Dec: "icon like that for writing page", then "replicate it, its
 * just an svg"): a long vane like a leaf, its upper edge sweeping to a point at the top right, one notch cut in its
 * lower edge, the shaft running through it and out as a short tail at the bottom left. Pointed at, the quill dips
 * and writes a short stroke of ink under its nib.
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
          <path d="M4.5 16C4.8 11 7.5 6 11.3 3.6 14.5 2.2 18 2 22 2 21 4.6 20.3 6.3 19.4 7.6L16.5 8.1 17.4 10.4C13.8 13.8 9.5 15.6 4.5 16Z" />
          <path d="M12.7 8.4Q8.5 10.8 5.6 14.6" />
          <path d="M4.5 16Q3 18.5 2 22" />
        </motion.g>
        <motion.path className="quill-ink" d="M3 22.5h5" initial={{ pathLength: 0, opacity: 0 }} />
      </motion.svg>
    );
  },
);

QuillIcon.displayName = "QuillIcon";
export default QuillIcon;
