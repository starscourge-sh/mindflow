/** How wide a picture stands in a page: three widths rather than a free drag, since a page reads better in columns. One
 *  set of words for its own menu and for Settings' “Pictures in notes”; the `id` is what Settings keeps. */
export const PICTURE_SIZES = [
  { id: 'small', label: 'Small', width: '35%' },
  { id: 'medium', label: 'Medium', width: '60%' },
  { id: 'full', label: 'Full width', width: '100%' }
] as const
