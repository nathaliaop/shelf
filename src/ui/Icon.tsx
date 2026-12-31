const PATHS = {
  year: "M4 6h16v14H4ZM4 10h16M8 3v4M16 3v4",
  read: "M12 6c-2-2-5-2-8-2v14c3 0 6 0 8 2c2-2 5-2 8-2V4c-3 0-6 0-8 2ZM12 6v14",
  watch: "M3 5h18v12H3ZM8 21h8",
  play: "M7 8h10a4 4 0 0 1 4 5l-1 4a2 2 0 0 1-4 0l-1-2H9l-1 2a2 2 0 0 1-4 0l-1-4a4 4 0 0 1 4-5ZM8 10.5v3M6.5 12h3M16 12h.1",
  down: "M6 9l6 7l6-7",
  right: "M5 12h14M13 6l6 6l-6 6",
  left: "M19 12H5M11 6l-6 6l6 6",
  edit: "M4 20l1-5L16 4l4 4L9 19ZM13.500 6.500l4 4",
  close: "M6 6l12 12M18 6L6 18",
  settings: "M10.1 5.0L10.3 2.3L13.7 2.3L13.9 5.0L15.6 5.8L17.6 4.0L20.0 6.4L18.2 8.4L19.0 10.1L21.7 10.3L21.7 13.7L19.0 13.9L18.2 15.6L20.0 17.6L17.6 20.0L15.6 18.2L13.9 19.0L13.7 21.7L10.3 21.7L10.1 19.0L8.4 18.2L6.4 20.0L4.0 17.6L5.8 15.6L5.0 13.9L2.3 13.7L2.3 10.3L5.0 10.1L5.8 8.4L4.0 6.4L6.4 4.0L8.4 5.8ZM12 8.900a3.100 3.100 0 1 0 .01 0Z",
  info: "M12 3a9 9 0 1 0 .01 0ZM12 11v5.500M12 7.500h.01",
  plus: "M12 5v14M5 12h14",
  search: "M10.500 4a6.500 6.500 0 1 0 .01 0ZM15.500 15.500L21 21",
  check: "M5 13l5 5L20 6",
  refresh: "M20 11a8 8 0 0 0-14-4L3 10M3 4v6h6M4 13a8 8 0 0 0 14 4l3-3M21 20v-6h-6",
  filter: "M3 8h6M15 8h6M3 16h3M12 16h9M12 5a3 3 0 1 0 .01 0ZM9 13a3 3 0 1 0 .01 0Z",
  pin: "M9 3h6M10 3v6l-3 4h10l-3-4V3M12 13v8",
  heart: "M12 20C5 15 3 12 3 8.500a4.500 4.500 0 0 1 9-1.500a4.500 4.500 0 0 1 9 1.500C21 12 19 15 12 20Z",
  list: "M4 6h16M4 12h16M4 18h16",
  grid: "M4 4h7v7H4ZM13 4h7v7h-7ZM4 13h7v7H4ZM13 13h7v7h-7Z",
  trash: "M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13",
  trophy: "M8 4h8v6a4 4 0 0 1-8 0ZM8 5H4v2a4 4 0 0 0 4 4M16 5h4v2a4 4 0 0 1-4 4M12 14v4M8 20h8M10 18h4",
  star: "M12 3.500l2.600 5.500l6 .8l-4.400 4.200l1.100 6L12 17.100L6.700 20l1.100-6L3.400 9.800l6-.8Z",
  sun: "M12 8a4 4 0 1 0 .01 0ZM12 2.500v2M12 19.500v2M2.500 12h2M19.500 12h2M5.300 5.300l1.400 1.400M17.300 17.300l1.400 1.400M5.300 18.700l1.400-1.400M17.300 6.700l1.400-1.400",
  moon: "M19.500 14.500A8 8 0 0 1 9.500 4.500a8 8 0 1 0 10 10Z",
  text: "M3 19l5-13l5 13M5 15h6M15 19l3-8l3 8M16 16.500h4",
  keyboard: "M3 6h18v12H3ZM7 10h.010M11 10h.010M15 10h.010M7.500 14h9",
  window: "M4 5h16v14H4ZM4 9.500h16M7 7.300h.010",
  exit: "M13 4H5v16h8M10 12h10M16 8l4 4l-4 4",
  gauge: "M4 17a8.500 8.500 0 1 1 16 0M12 15l4-5",
  wifi: "M3 9.500c5-5 13-5 18 0M6.500 13.500c3-3 8-3 11 0M12 18h.010",
  shield: "M12 3l7 3v5c0 5-3 8-7 10c-4-2-7-5-7-10V6Z",
  copy: "M9 9h10v11H9ZM5 15H4V4h11v1",
} as const;
export type IconName = keyof typeof PATHS;

export function Icon({ name, size = 20 }: { name: IconName; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.200" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={PATHS[name]} />
    </svg>
  );
}
