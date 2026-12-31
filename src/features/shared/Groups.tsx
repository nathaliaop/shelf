import { Fragment, type ReactNode } from "react";
import type { Group } from "@/domain/groups";
import type { MediaItem } from "@/domain/types";
import { t } from "@/i18n";
import { Rows, SectionTitle } from "./TitleRow";

/** Titles under the name of their group. One group alone needs no name. */
export const Groups = ({ groups, children }: { groups: Group[]; children: (item: MediaItem, index: number) => ReactNode }) =>
  groups.map(({ name, items }) => (
    <Fragment key={name}>
      {groups.length > 1 && <SectionTitle aside={items.length}>{typeof name === "number" ? name : t().groups[name]}</SectionTitle>}
      <Rows>{items.map(children)}</Rows>
    </Fragment>
  ));
