import { peopleOf } from "@/domain/company";
import type { MediaItem } from "@/domain/types";
import { t } from "@/i18n";
import type { Option } from "@/ui/controls";

const PREFIX = "with:";
/** More choices for a page's filter: each person something on it is saved to do with. None, most of the time. */
export const withOptions = (items: MediaItem[]): Option<string>[] =>
  [...new Set(items.flatMap(peopleOf))].sort().map((person) => ({ value: PREFIX + person, label: t().describe.withPerson(person), count: items.filter((i) => peopleOf(i).includes(person)).length }));
/** Null when the choice is not about a person. */
export const isWith = (item: MediaItem, choice: string): boolean | null => (choice.startsWith(PREFIX) ? peopleOf(item).includes(choice.slice(PREFIX.length)) : null);
