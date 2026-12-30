import css from "./Wordmark.module.css";

export const Wordmark = () => (
  <span className={css.wordmark}>
    shelf
    <svg viewBox="0 0 104 9" preserveAspectRatio="none" aria-hidden="true">
      <path d="M2 6q14-6 26-1t26-1 24 1 24-2" fill="none" stroke="var(--coral)" strokeWidth="3" strokeLinecap="round" />
    </svg>
  </span>
);

/** The drawing and the name, as on top of every page. */
export const Brand = () => (
  <span className={css.brand}>
    <ShelfMark size={40} />
    <Wordmark />
  </span>
);

/** The app icon as a drawing: a book, a play sign and a controller on a shelf. */
export const ShelfMark = ({ size = 56 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="19 22 58 58" fill="none" stroke="var(--ink)" strokeWidth="2.200" strokeLinejoin="round" strokeLinecap="round" aria-hidden="true">
    <path d="M22 66q26 2 52 0" stroke="var(--coral)" strokeWidth="4" />
    <rect x="24" y="36" width="9" height="25" rx="1.800" fill="#6c93c7" />
    <path d="M38 45.500v14l10.500-7Z" fill="#ffe38a" />
    <path d="M58.500 45.500H68c4 0 5.500 4.500 6.100 10 .4 4-2.800 5.500-5 3.100l-2-2.200h-7.700l-2 2.200c-2.200 2.400-5.400.9-5-3.100.6-5.500 2.100-10 6.100-10Z" fill="#e8796b" />
    <path d="M59.300 49.200v3.800M57.400 51.100h3.800M67.600 51.100h.1" strokeWidth="1.700" />
  </svg>
);
