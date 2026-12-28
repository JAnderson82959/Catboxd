import type { CSSProperties } from "react";
import styles from "./ui.module.css";

export const PAW =
  "M12 12c-3.2 0-6 3-6 5.8C6 20 7.6 21 9.3 21c1 0 1.8-.5 2.7-.5s1.7.5 2.7.5c1.7 0 3.3-1 3.3-3.2C18 15 15.2 12 12 12zM4.2 8a2 2.6 0 1 0 .01 0zM9 3a2 2.7 0 1 0 .01 0zM15 3a2 2.7 0 1 0 .01 0zM19.8 8a2 2.6 0 1 0 .01 0z";

export function Paws({ value, width = 84, hidden }: { value: number; width?: number; hidden?: boolean }) {
  return (
    <svg
      viewBox="0 0 120 24"
      className={styles.paws}
      style={{ "--width": `${width}px` } as CSSProperties}
      {...(hidden ? { "aria-hidden": true } : { role: "img", "aria-label": `${value} out of 5 paws` })}
    >
      {[0, 1, 2, 3, 4].map((i) => (
        <g key={i} transform={`translate(${i * 24} 0)`}>
          <path d={PAW} fill="var(--paw-empty)" />
          {value > i && (
            <svg width={value >= i + 1 ? 24 : 12} height="24" viewBox={value >= i + 1 ? "0 0 24 24" : "0 0 12 24"}>
              <path d={PAW} fill="var(--accent)" />
            </svg>
          )}
        </g>
      ))}
    </svg>
  );
}
