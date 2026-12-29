"use client";

import type { CSSProperties } from "react";
import { Stars } from "./stars";
import styles from "./ui.module.css";

export function RatingInput({ value, onChange, width, name }: { value: number; onChange: (v: number) => void; width: number; name?: string }) {
  return (
    <div className={styles.rater} style={{ "--width": `${width}px` } as CSSProperties}>
      <Stars value={value} width={width} hidden />
      <input
        className={styles.range}
        type="range"
        name={name}
        min={0}
        max={5.25}
        step={0.5}
        value={value}
        onChange={(e) => onChange(Math.min(5, Number(e.target.value)))}
        aria-label="Your rating, half stars allowed"
        aria-valuetext={value ? `${value} out of 5 stars` : "Not rated"}
      />
    </div>
  );
}
