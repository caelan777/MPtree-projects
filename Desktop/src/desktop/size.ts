import { useEffect, useState } from "react";

/** The size of the window, followed while it is dragged. */
export function useWindowSize(): { W: number; H: number } {
  const [size, setSize] = useState(() => ({ W: window.innerWidth, H: window.innerHeight }));
  useEffect(() => {
    const on = () => setSize(s => (s.W === window.innerWidth && s.H === window.innerHeight ? s : { W: window.innerWidth, H: window.innerHeight }));
    window.addEventListener("resize", on);
    return () => window.removeEventListener("resize", on);
  }, []);
  return size;
}
