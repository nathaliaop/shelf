import { lookUpAddress } from "@/domain/highlights";
import type { Highlight } from "@/domain/types";
import { t } from "@/i18n";
import { Icon } from "@/ui/Icon";
import css from "./Quotes.module.css";

export const SearchLink = ({ highlight }: { highlight: Highlight }) => (
  <a className={css.search} href={lookUpAddress(highlight)} target="_blank" rel="noreferrer" aria-label={t().quotes.searchFor(highlight.text)}>
    <Icon name="search" />
  </a>
);
