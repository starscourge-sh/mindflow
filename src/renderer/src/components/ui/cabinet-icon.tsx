import { forwardRef, useImperativeHandle, useCallback } from "react";
import type { AnimatedIconHandle, AnimatedIconProps } from "./types";
import { motion } from "motion/react";
import { useBeat } from "./beat";

/** A project: a cabinet of two drawers, each with its handle (the owner's example, 26 Nov). On hover the top drawer
 * slides out a little and back. */
const CabinetIcon = forwardRef<AnimatedIconHandle, AnimatedIconProps>(
  (
    { size = 24, color = "currentColor", strokeWidth = 2, className = "" },
    ref,
  ) => {
    const [scope, animate] = useBeat(0.83);

    const start = useCallback(() => {
      animate(".drawer-top", { y: -1.5 }, { duration: 0.25, ease: "easeInOut" });
    }, [animate]);

    const stop = useCallback(() => {
      animate(".drawer-top", { y: 0 }, { duration: 0.2, ease: "easeInOut" });
    }, [animate]);

    useImperativeHandle(ref, () => ({
      startAnimation: start,
      stopAnimation: stop,
    }));

    return (
      <motion.svg
        ref={scope}
        onHoverStart={start}
        onHoverEnd={stop}
        xmlns="http://www.w3.org/2000/svg"
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill="none"
        stroke={color}
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        strokeLinejoin="round"
        className={`cursor-pointer ${className}`}
        style={{ overflow: "visible" }}
      >
        <rect x="4" y="3" width="16" height="18" rx="3" />
        <path d="M4 12h16" />
        <motion.path className="drawer-top" d="M10 7.5h4" />
        <path d="M10 16.5h4" />
      </motion.svg>
    );
  },
);

CabinetIcon.displayName = "CabinetIcon";
export default CabinetIcon;
