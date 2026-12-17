import { useSyncExternalStore } from "react"
import type { Editor } from "@tiptap/core"

/**
 * Whether a note can be written in now, kept current. A block drawn in a note (a meeting, a callout, an embedded note,
 * a recording) is not drawn again when the note is locked or unlocked: `editor.setEditable` tells only its "update"
 * listeners. Read once while drawing, the answer stayed as it was when the block was first drawn.
 */
export const useEditable = (editor: Editor): boolean =>
  useSyncExternalStore(
    (changed) => (editor.on("update", changed), () => void editor.off("update", changed)),
    () => !editor.isDestroyed && editor.isEditable,
  )
