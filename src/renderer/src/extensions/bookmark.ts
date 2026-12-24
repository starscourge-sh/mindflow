import { Node, mergeAttributes } from "@tiptap/core"
import { bookmarkNodeView } from "@/components/bookmark/bookmark-node-view"
import { CARD_FIELDS } from "@/extensions/card-link"
import { siteIcon } from "../../../main/site-hosts"

/**
 * A link rendered as a preview card: thumbnail, title, description, site.
 *
 * The metadata is fetched once and stored on the node, so the card keeps
 * working offline and never refetches while you type.
 */
export interface BookmarkAttributes {
  href: string
  title: string
  description: string
  image: string
  icon: string
  site: string
  /** Where the picture and icon came from on the site; `image` and `icon` hold the copies kept with the notes. */
  imageSource?: string
  iconSource?: string
  /** Identifies the card so the fetch that follows can find it again. */
  id?: string
  loading?: boolean
}

declare module "@tiptap/core" {
  interface Commands<ReturnType> {
    bookmark: {
      setBookmark: (attributes: BookmarkAttributes) => ReturnType
    }
  }
}

export const Bookmark = Node.create({
  name: "bookmark",
  group: "block",
  atom: true,
  draggable: true,
  selectable: true,

  addAttributes() {
    // Everything here stays a string. The default parser runs values through
    // `fromString`, so an all-digits title would come back as a number and
    // ProseMirror's renderer throws on a numeric text child.
    const text = (name: string) => ({
      default: "",
      parseHTML: (element: HTMLElement) => element.getAttribute(name) ?? "",
    })

    return {
      href: text("href"),
      title: text("title"),
      description: text("description"),
      image: text("image"),
      icon: text("icon"),
      site: text("site"),
      imageSource: { default: "", parseHTML: (element: HTMLElement) => element.getAttribute("data-image-source") ?? "", renderHTML: (attrs: Record<string, string>) => (attrs.imageSource ? { "data-image-source": attrs.imageSource } : {}) },
      iconSource: { default: "", parseHTML: (element: HTMLElement) => element.getAttribute("data-icon-source") ?? "", renderHTML: (attrs: Record<string, string>) => (attrs.iconSource ? { "data-icon-source": attrs.iconSource } : {}) },
      // Neither belongs in the HTML: a copied card would come back stuck on
      // "Loading..." and sharing its id with the original, so the fetch that
      // is still running would patch the wrong one.
      id: { default: "", rendered: false },
      loading: { default: false, rendered: false },
    }
  },

  parseHTML() {
    // Link's `a[href]` rule would otherwise win and the card would paste back
    // as an ordinary link: marks are tried before nodes at equal priority.
    return [{ tag: "a[data-bookmark]", priority: 100 }]
  },

  renderHTML({ HTMLAttributes, node }) {
    const { href, title, description, image, site, loading } = node.attrs
    const icon = siteIcon(href ?? "", node.attrs.icon ?? "")

    return [
      "a",
      mergeAttributes(HTMLAttributes, {
        "data-bookmark": "",
        ...(loading ? { "data-loading": "" } : {}),
        class: "tiptap-bookmark",
        href,
        target: "_blank",
        rel: "noopener noreferrer",
      }),
      ...(image && !loading ? [["span", { class: "tiptap-bookmark-frame", style: `--bookmark-art: url(${JSON.stringify(image)})` }, ["img", { class: "tiptap-bookmark-image", src: image, alt: "" }]]] : []),
      [
        "span",
        { class: "tiptap-bookmark-body" },
        ["span", { class: "tiptap-bookmark-title" }, title || href],
        ...(description
          ? [["span", { class: "tiptap-bookmark-description" }, description]]
          : []),
        [
          "span",
          { class: "tiptap-bookmark-site" },
          ...(icon && !loading
            ? [["img", { class: "tiptap-bookmark-icon", src: icon, alt: "" }]]
            : []),
          // Copied or exported mid-fetch, a card is just its link: no "Loading...".
          ["span", {}, loading ? "" : site],
        ],
      ],
    ]
  },

  /**
   * An ordinary link. The card is a link with a picture fetched for it, and
   * the picture is this app's doing, so plain markdown gets the link back.
   * Without this the serializer has no renderer for the node and writes an
   * empty string: the card left the document silently.
   */
  addNodeView() {
    return bookmarkNodeView
  },

  /**
   * Obsidian's link card, the fenced `cardlink` block: every field the card
   * shows, so it reads back as the same card rather than a bare link.
   */
  renderMarkdown(node): string {
    const attrs = (node.attrs ?? {}) as Record<string, string>
    const lines = Object.entries(CARD_FIELDS)
      .filter(([, attr]) => attrs[attr])
      .map(([field, attr]) => `${field}: "${String(attrs[attr]).replace(/\s+/g, " ")}"`)
    return ["```cardlink", ...lines, "```"].join("\n")
  },

  addCommands() {
    return {
      setBookmark:
        (attributes) =>
        ({ commands }) =>
          commands.insertContent({ type: this.name, attrs: attributes }),
    }
  },
})
