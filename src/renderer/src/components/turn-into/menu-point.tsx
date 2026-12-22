import { createPortal } from "react-dom"
import { DropdownMenuTrigger } from "@/components/tiptap-ui-primitive/dropdown-menu"

/**
 * What a menu opened at the pointer hangs from: the spot pressed, on the screen itself. Held inside the note it was
 * placed against the block's grip, and the grip, gone to that block a moment after the press, took the menu with it:
 * most of a right-click menu stood above the window (22 Dec).
 */
export const MenuPoint = ({ at }: { at: { x: number; y: number } }): React.ReactPortal => createPortal(
  <DropdownMenuTrigger asChild>
    <span className="tiptap-block-menu-anchor" style={{ position: "fixed", left: at.x, top: at.y }} />
  </DropdownMenuTrigger>, document.body)
