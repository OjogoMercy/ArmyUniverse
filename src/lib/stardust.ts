// Client-side trigger for the Stardust animation language. Call it right
// after the server confirms an award; <StardustLayer /> (member layout) plays
// the "+N ✨" float and flies particles to the header pill, and
// <StardustCount /> counts the pill up when they arrive.

export const STARDUST_EVENT = "au:stardust";
export const STARDUST_ARRIVED = "au:stardust-arrived";

export type StardustDetail = { amount: number; x: number; y: number };

export function celebrateStardust(amount: number, from?: Element | null) {
  if (typeof window === "undefined" || !(amount > 0)) return;
  let x = window.innerWidth / 2;
  let y = window.innerHeight / 2;
  if (from?.isConnected) {
    const r = from.getBoundingClientRect();
    // Only use the element if it's actually on screen.
    if (r.bottom > 0 && r.top < window.innerHeight) {
      x = r.left + r.width / 2;
      y = r.top + r.height / 2;
    }
  }
  window.dispatchEvent(new CustomEvent<StardustDetail>(STARDUST_EVENT, { detail: { amount, x, y } }));
}
