import { Extension } from "@tiptap/core"

/**
 * Stickers and ornaments (item 251, the owner's journal pages: the skull on its plinth, the drawn crystals, the relief
 * tile, the "me with my fountain pens" banner). A small set of ornaments drawn for the app (so nothing to license),
 * each put in as a picture with a die-cut white edge (`sticker`, drawn in page-looks.css), and caption banners: a line
 * set in a bold display hand, as the reference's captions are. A banner is the person's own words in another hand; an
 * ornament is a picture like any other (move, size, caption or delete it the same way).
 */
declare module "@tiptap/core" {
  interface Commands<ReturnType> {
    ornaments: {
      /** The line the caret is on as a caption banner, or back to a plain line. */
      toggleBanner: () => ReturnType
    }
  }
}

const svg = (body: string, view = "0 0 120 120"): string =>
  `data:image/svg+xml;utf8,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="${view}" width="240" height="240">${body}</svg>`)}`

/** Muted inks, from the Heroine's Journey page's gold, bronze, dusty pink and sage. */
export const ORNAMENTS: { name: string; src: string }[] = [
  {
    name: "Crystal",
    src: svg(`<g fill="none" stroke="#b07a7a" stroke-width="2.2" stroke-linejoin="round"><path d="M60 8 92 34 84 92 60 112 36 92 28 34Z" fill="#e8c9c4" fill-opacity=".55"/><path d="M60 8 60 112M28 34 60 50 92 34M36 92 60 74 84 92M60 50v24"/></g>`)
  },
  {
    name: "Copper stone",
    src: svg(`<path d="M22 50 44 26h40l18 26-16 34H38Z" fill="#b8734a"/><path d="M44 26 54 50h26l4-24M22 50h32M80 50h22M54 50 38 86M80 50l6 36" fill="none" stroke="#7a4527" stroke-width="2"/><path d="M54 50 44 26 22 50Z" fill="#d79b6c"/><path d="M54 50h26L66 86H38Z" fill="#9c5d39"/>`)
  },
  {
    name: "Laurel",
    src: svg(`<g fill="#8a9a6b" stroke="#5f6e45" stroke-width="1.2"><path d="M60 112C40 92 30 66 34 24" fill="none" stroke-width="2.4"/>${[30, 44, 58, 72, 86].map((y, n) => `<ellipse cx="${n % 2 ? 46 : 24}" cy="${y}" rx="11" ry="5" transform="rotate(${n % 2 ? 35 : -35} ${n % 2 ? 46 : 24} ${y})"/>`).join("")}<path d="M60 112C80 92 90 66 86 24" fill="none" stroke-width="2.4"/>${[30, 44, 58, 72, 86].map((y, n) => `<ellipse cx="${n % 2 ? 74 : 96}" cy="${y}" rx="11" ry="5" transform="rotate(${n % 2 ? -35 : 35} ${n % 2 ? 74 : 96} ${y})"/>`).join("")}</g>`)
  },
  {
    name: "Crescent moon",
    src: svg(`<path d="M74 14a46 46 0 1 0 30 76A38 38 0 1 1 74 14Z" fill="#d7b46a" stroke="#9c7a33" stroke-width="2"/><g fill="#d7b46a"><path d="m96 22 2 6 6 2-6 2-2 6-2-6-6-2 6-2Z"/><path d="m106 50 1.4 4 4 1.4-4 1.4-1.4 4-1.4-4-4-1.4 4-1.4Z"/></g>`)
  },
  {
    name: "Wax seal",
    src: svg(`<path d="M60 10c8 0 10 6 17 8s13-1 17 6-2 11 0 18 9 10 6 17-10 6-12 13 2 13-5 17-11-2-18 1-9 10-17 10-10-7-17-10-14 3-18-1 2-11-5-17-12-5-12-13 6-10 6-17-6-12-1-18 12-4 17-6 9-8 17-8Z" fill="#8e3a36"/><circle cx="60" cy="62" r="30" fill="none" stroke="#6b2522" stroke-width="3"/><path d="M48 76V50l12 14 12-14v26" fill="none" stroke="#6b2522" stroke-width="4" stroke-linejoin="round"/>`)
  },
  {
    name: "Fleuron",
    src: svg(`<g fill="none" stroke="#6b5a44" stroke-width="3" stroke-linecap="round"><path d="M20 62c20-2 30-18 40-18s20 16 40 18"/><path d="M60 44c-6-12-2-24 8-28-2 10 2 18-8 28Z" fill="#a08a6a"/><path d="M40 60c-8 10-6 22 4 28 0-10 6-16-4-28ZM80 60c8 10 6 22-4 28 0-10-6-16 4-28Z" fill="#a08a6a"/><circle cx="60" cy="62" r="4" fill="#6b5a44"/></g>`)
  }
]

export const Ornaments = Extension.create({
  name: "ornaments",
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
