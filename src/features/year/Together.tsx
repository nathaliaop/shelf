import { toDoTogether } from "@/domain/company";
import { t } from "@/i18n";
import { useLibrary } from "@/features/shared/hooks";
import { SectionTitle } from "@/features/shared/TitleRow";
import { openItem } from "@/store/uiStore";
import { Polaroid } from "@/ui/Polaroid";
import css from "./Archive.module.css";

/** What is saved to do with each person, all kinds side by side. Nothing at all until a name is written down. */
export const Together = () =>
  toDoTogether(useLibrary()).map(({ person, items }) => (
    <section key={person}>
      <SectionTitle aside={items.length}>{t().describe.withPerson(person)}</SectionTitle>
      <div className={css.grid}>
        {items.map((item, i) => (
          <Polaroid mixed key={item.id} item={item} index={i} onOpen={() => openItem(item.id)} caption={<strong>{item.title}</strong>} />
        ))}
      </div>
    </section>
  ));
