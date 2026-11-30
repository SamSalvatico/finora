import { useSyncExternalStore } from "react";

// Match the existing shell breakpoint. Mobile keeps its current composition.
const media = window.matchMedia("(min-width: 851px)");
const subscribe = (notify: () => void) => {
  media.addEventListener("change", notify);
  return () => media.removeEventListener("change", notify);
};
export function useDesktop() {
  return useSyncExternalStore(subscribe, () => media.matches);
}
