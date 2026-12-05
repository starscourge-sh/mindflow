import { forwardRef, useImperativeHandle, useCallback } from "react";
import type { AnimatedIconHandle, AnimatedIconProps } from "./types";
import { motion, useAnimate } from "motion/react";

/**
 * The Map's sign: four notes joined, drawn as a graph (lucide's Waypoints), not a chain link (the owner, 6 Dec: "isnt
 * there a more graph looking icon for graph?"). On pointing, the notes swell one after another, as links light.
 */
const GraphIcon = forwardRef<AnimatedIconHandle, AnimatedIconProps>(
  ({ size = 24, color = "currentColor", strokeWidth = 2, className = "" }, ref) => {
    const [scope, animate] = useAnimate();

    const start = useCallback(async () => {
      ["left", "top", "right", "bottom"].forEach((one, n) =>
        animate(`.graph-${one}`, { scale: [1, 1.35, 1] }, { duration: 0.3, delay: n * 0.06, ease: "easeInOut" }),
      );
    }, [animate]);

    const stop = useCallback(async () => {
      animate(".graph-node", { scale: 1 }, { duration: 0.2, ease: "easeInOut" });
    }, [animate]);

    useImperativeHandle(ref, () => ({ startAnimation: start, stopAnimation: stop }));

    return (
      <motion.svg
        ref={scope}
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
        onHoverStart={start}
        onHoverEnd={stop}
      >
        <path d="m10.586 5.414-5.172 5.172" />
        <path d="m18.586 13.414-5.172 5.172" />
        <path d="M6 12h12" />
        <motion.circle className="graph-node graph-left" cx="4" cy="12" r="2" style={{ transformBox: "fill-box", transformOrigin: "center" }} />
        <motion.circle className="graph-node graph-top" cx="12" cy="4" r="2" style={{ transformBox: "fill-box", transformOrigin: "center" }} />
        <motion.circle className="graph-node graph-right" cx="20" cy="12" r="2" style={{ transformBox: "fill-box", transformOrigin: "center" }} />
        <motion.circle className="graph-node graph-bottom" cx="12" cy="20" r="2" style={{ transformBox: "fill-box", transformOrigin: "center" }} />
      </motion.svg>
    );
  },
);

GraphIcon.displayName = "GraphIcon";

export default GraphIcon;
