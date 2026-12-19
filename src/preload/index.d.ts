// window.api's type is the preload's object itself (index.ts), so each method is written once.
import type { Api } from './index'

/** A sticky's frost (main/frost.ts): whether to frost, its screen's desktop picture small and blurred (or null), where that screen is, and where the window is. */
export type Frost = { on: boolean; image: string | null; display: { x: number; y: number; width: number; height: number }; at: { x: number; y: number } }

export interface LinkMetadata {
  href: string
  title: string
  description: string
  image: string
  icon: string
  site: string
  /** The site's own address for the picture and icon, kept beside the copies in `image` and `icon`. */
  imageSource?: string
  iconSource?: string
  /**
   * Why the page gave no card, when it gave none (the address alone came back): `unreachable`, it could not be fetched;
   * `missing`, the site answered with an error (no page there); `none`, the page was read and names nothing for a card.
   */
  failed?: 'unreachable' | 'missing' | 'none'
}

/** A picture as the look window shows it; `rect` is where it sits on screen, if it is in view. */
export interface LookPicture {
  src: string
  width: number
  height: number
  caption: string
  rect?: { x: number; y: number; width: number; height: number }
}

declare global {
  interface Window {
    api: Api
  }
}
