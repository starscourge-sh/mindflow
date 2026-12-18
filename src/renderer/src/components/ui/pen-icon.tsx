import { forwardRef, useImperativeHandle, useCallback } from "react";
import type { AnimatedIconHandle, AnimatedIconProps } from "./types";
import { scaledStrokeWidth } from "./types";
import { motion } from "motion/react";
import { useBeat } from "./beat";

const PenIcon = forwardRef<AnimatedIconHandle, AnimatedIconProps>(
  (
    { size = 24, color = "currentColor", strokeWidth = 2, className = "" },
    ref,
  ) => {
    const [scope, animate] = useBeat(0.24);

    // One lift and back while the slash draws, in one beat. It was a four-way wiggle squeezed into 72 ms, then the
    // slash in two more steps: it read as a glitch, as the quill's did (the owner, 18 Dec).
    const start = useCallback(() => {
      animate(".pen-group", { rotate: [0, -6, 0], y: [0, -2, 0] }, { duration: 1, ease: "easeInOut" });
      animate(".pen-slash", { pathLength: [0, 1, 1], opacity: [0, 1, 0] }, { duration: 1, ease: "easeOut", times: [0, 0.55, 1] });
    }, [animate]);

    const stop = useCallback(() => {
      animate(
        ".pen-group",
        { x: 0, y: 0, rotate: 0 },
        { duration: 0.2, ease: "easeInOut" },
      );
    }, [animate]);

    useImperativeHandle(ref, () => ({
      startAnimation: start,
      stopAnimation: stop,
    }));

    return (
      <motion.svg
        ref={scope}
        width={size}
        height={size}
        viewBox="0 0 32 32"
        fill="none"
        stroke={color}
        strokeWidth={scaledStrokeWidth(strokeWidth, 32)}
        strokeLinecap="round"
        strokeMiterlimit="10"
        className={`cursor-pointer ${className}`}
        style={{ overflow: "visible" }}
        onHoverStart={start}
        onHoverEnd={stop}
      >
        <motion.g
          className="pen-group"
          style={{
            transformOrigin: "50% 50%",
            transformBox: "fill-box",
          }}
        >
          {/* Slash animation (pathLength works now) */}
          <motion.path
            className="pen-slash"
            d="M20 6 L26 12"
            initial={{ pathLength: 0, opacity: 0 }}
          />

          {/* Pen body */}
          <motion.path
            className="pen-body"
            d="m10.5,27.5l-8,2 2-8L22.257,3.743c1.657-1.657,4.343-1.657,6,0s1.657,4.343,0,6L10.5,27.5Z"
          />
        </motion.g>
      </motion.svg>
    );
  },
);

PenIcon.displayName = "PenIcon";
export default PenIcon;
