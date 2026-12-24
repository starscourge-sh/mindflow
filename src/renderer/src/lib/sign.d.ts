/** The hanging sign (sign.js). `turn(true)` leaves it on its other side; `nudge` sets it swinging a little. */
export function hang(el: HTMLElement, open?: boolean, still?: boolean): { turn: (open: boolean) => void; nudge: () => void }
