import type { CSSProperties } from "react";
import styles from "./ui.module.css";

const STAR = "M12 1.8l3.1 6.6 7.1.9-5.2 5 1.3 7.1L12 17.9l-6.3 3.5L7 14.3l-5.2-5 7.1-.9z";

export function Stars({ value, width = 84, hidden }: { value: number; width?: number; hidden?: boolean }) {
  return (
    <svg
      viewBox="0 0 120 24"
      className={styles.stars}
      style={{ "--width": `${width}px` } as CSSProperties}
      {...(hidden ? { "aria-hidden": true } : { role: "img", "aria-label": `${value} out of 5 stars` })}
    >
      {[0, 1, 2, 3, 4].map((i) => (
        <g key={i} transform={`translate(${i * 24} 0)`}>
          <path d={STAR} fill="var(--star-empty)" />
          {value > i && (
            <svg width={value >= i + 1 ? 24 : 12} height="24" viewBox={value >= i + 1 ? "0 0 24 24" : "0 0 12 24"}>
              <path d={STAR} fill="var(--accent)" />
            </svg>
          )}
        </g>
      ))}
    </svg>
  );
}
