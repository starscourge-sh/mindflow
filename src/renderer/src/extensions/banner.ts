import { Extension } from "@tiptap/core"

/**
 * Two looks a block can wear: a caption banner, a line set in a bold display hand (item 251, the owner's journal
 * pages), and a picture shown as a sticker, cut out with a die-cut white edge (drawn in page-looks.css), which is how a
 * picture's “Cut out” shows (picture-looks.ts).
 */
declare module "@tiptap/core" {
  interface Commands<ReturnType> {
    banner: {
      /** The line the caret is on as a caption banner, or back to a plain line. */
      toggleBanner: () => ReturnType
    }
  }
}

export const Banner = Extension.create({
  name: "banner",
  addGlobalAttributes() {
    return [{
      types: ["paragraph"],
      attributes: {
        banner: {
          default: false,
          parseHTML: (element) => element.hasAttribute("data-banner"),
          renderHTML: (attributes) => (attributes.banner ? { "data-banner": "" } : {}),
        },
      },
    }, {
      types: ["image"],
      attributes: {
        sticker: {
          default: false,
          parseHTML: (element) => element.hasAttribute("data-sticker"),
          renderHTML: (attributes) => (attributes.sticker ? { "data-sticker": "" } : {}),
        },
      },
    }]
  },
  addCommands() {
    return {
      toggleBanner: () => ({ editor, commands }) =>
        editor.isActive("paragraph") && commands.updateAttributes("paragraph", { banner: !editor.getAttributes("paragraph").banner }),
    }
  },
})
