import { isPaused } from "@/domain/groups";
import { toggleLater } from "@/domain/mutations";
import type { MediaItem } from "@/domain/types";
import { t } from "@/i18n";
import { editItem } from "@/store/shelfStore";
import { Button } from "@/ui/Button";
import { Actions } from "./TitleRow";

/** What is paused has one thing to do: go on. */
export const ResumeButton = ({ item }: { item: MediaItem }) =>
  isPaused(item) && (
    <Actions>
      <Button onClick={() => editItem(item.id, toggleLater)}>{t().watch.backInLine}</Button>
    </Actions>
  );
