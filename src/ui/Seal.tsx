import css from "./Seal.module.css";
import { cx } from "./cx";

/** A star-edged sticker for something worth showing off. Where it goes is up to the page. */
export function Seal({ value, label, onOpen, className }: { value: number; label: string; onOpen: () => void; className?: string | undefined }) {
  const edge = Array.from({ length: 48 }, (_, i) => {
    const r = i % 2 ? 40 : 47;
    const a = (i * Math.PI) / 24;
    return `${(r * Math.cos(a)).toFixed(1)} ${(r * Math.sin(a)).toFixed(1)}`;
  }).join("L");
  return (
    <button type="button" className={cx(css.seal, className)} onClick={onOpen}>
      <svg viewBox="-50 -50 100 100" aria-hidden="true">
        <path d={`M${edge}Z`} fill="#6fa66b" stroke="#fff" strokeWidth="3" strokeLinejoin="round" />
      </svg>
      <span>
        <strong>{value}</strong> {label}
      </span>
    </button>
  );
}
