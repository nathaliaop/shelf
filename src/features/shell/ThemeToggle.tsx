import { t } from "@/i18n";
import { editSettings } from "@/store/shelfStore";
import { IconButton } from "@/ui/Button";
import { usePaper } from "./appearance";

export function ThemeToggle() {
  const dark = usePaper() === "dark";
  return <IconButton icon={dark ? "sun" : "moon"} label={dark ? t().nav.toDay : t().nav.toNight} onClick={() => editSettings({ theme: dark ? "light" : "dark" })} />;
}
