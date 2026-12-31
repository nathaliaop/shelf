"use client";

import { useState, type ReactNode } from "react";
import { parsePeople } from "@/domain/company";
import { isIsoDate } from "@/domain/dates";
import { categoryOf, isMovie, mediumOf } from "@/domain/kinds";
import { logViewing, removeRun, updateRun } from "@/domain/mutations";
import type { MediaItem, Run } from "@/domain/types";
import { t } from "@/i18n";
import { hours, longDate } from "@/i18n/format";
import { company, joined, place, runDates } from "@/features/shared/describe";
import { useToday } from "@/features/shared/hooks";
import { PeopleField } from "@/features/shared/PeopleField";
import { useMovieAbout } from "@/services/about";
import { editItem } from "@/store/shelfStore";
import { Button, IconButton } from "@/ui/Button";
import { ConfirmButton } from "@/ui/ConfirmButton";
import { DateField, Fields, TextArea, TextField } from "@/ui/controls";
import { Select } from "@/ui/Select";
import { Paper } from "@/ui/marks";
import { Tape, TAPE_OF } from "@/ui/Polaroid";
import { About } from "./About";
import css from "./ItemSheet.module.css";

type Place = "home" | "theater" | "none";
/** One viewing of a movie: when, where and with whom. */
function ViewingForm({ item, run, onDone }: { item: MediaItem; run?: Run; onDone: () => void }) {
  const now = useToday();
  const [seen, setSeen] = useState(run?.finishedAt ?? now);
  const [place, setPlace] = useState<Place>(run ? (run.location ?? "none") : "home");
  const [venue, setVenue] = useState(run?.venue ?? "");
  const [company, setCompany] = useState((run?.watchedWith ?? item.withWhom).join(", "));
  const [notes, setNotes] = useState(run?.notes ?? "");
  const save = (): void => {
    if (!isIsoDate(seen)) return;
    const viewing = { startedAt: seen, finishedAt: seen, notes: notes.trim(), location: place === "none" ? null : place, venue: place === "theater" ? venue.trim() : "", watchedWith: parsePeople(company) };
    editItem(item.id, run ? updateRun(run.id, viewing) : logViewing(viewing));
    onDone();
  };
  return (
    <LogForm title={run ? t().detail.timeN(run.number) : t().detail.logViewing} item={item} run={run} onSave={save} onDone={onDone}>
      <Fields>
        <DateField label={t().detail.date} required value={seen} onChange={(e) => setSeen(e.target.value)} />
        <Select
          label={t().common.where}
          value={place}
          onChange={setPlace}
          options={[
            { value: "home", label: t().common.home },
            { value: "theater", label: t().common.theater },
            { value: "none", label: t().detail.notSaying },
          ]}
        />
        {place === "theater" && <TextField label={t().detail.whichTheater} placeholder={t().detail.theaterPlaceholder} value={venue} onChange={(e) => setVenue(e.target.value)} />}
      </Fields>
      <PeopleField value={company} onChange={setCompany} />
      <TextArea label={t().detail.notes} value={notes} onChange={(e) => setNotes(e.target.value)} />
    </LogForm>
  );
}

/** Notes and dates of a reading, watch or playthrough. */
function NotesForm({ item, run, onDone }: { item: MediaItem; run: Run; onDone: () => void }) {
  const now = useToday();
  const [started, setStarted] = useState(run.startedAt ?? "");
  const [finished, setFinished] = useState(run.finishedAt ?? "");
  const [notes, setNotes] = useState(run.notes);
  const save = (): void => {
    const rawStart = isIsoDate(started) ? started : null;
    const finishedAt = run.finishedAt ? (isIsoDate(finished) ? finished : null) : run.finishedAt;
    const startedAt = rawStart && finishedAt && rawStart > finishedAt ? finishedAt : rawStart;
    const lastAt = run.lastAt && run.lastAt > now ? null : run.lastAt;
    editItem(item.id, updateRun(run.id, { startedAt, finishedAt, lastAt, notes: notes.trim() }));
    onDone();
  };
  return (
    <LogForm title={runDates(run)} item={item} run={run} onSave={save} onDone={onDone}>
      <Fields>
        <DateField label={t().detail.started} value={started} onChange={(e) => setStarted(e.target.value)} />
        {run.finishedAt !== null && <DateField label={t().detail.finished[mediumOf(item)]} value={finished} onChange={(e) => setFinished(e.target.value)} />}
      </Fields>
      <TextArea label={t().detail.notes} value={notes} onChange={(e) => setNotes(e.target.value)} />
    </LogForm>
  );
}

function LogForm({ title, item, run, onSave, onDone, children }: { title: string; item: MediaItem; run: Run | undefined; onSave: () => void; onDone: () => void; children: ReactNode }) {
  return (
    <form
      className={css.form}
      onSubmit={(e) => {
        e.preventDefault();
        onSave();
      }}
    >
      <h3>{title}</h3>
      {children}
      <div className={css.row}>
        <Button type="submit">{t().common.save}</Button>
        <Button tone="plain" onClick={onDone}>
          {t().common.cancel}
        </Button>
        {run && <ConfirmButton label={t().common.remove} question={t().detail.removeRunAsk} onConfirm={() => editItem(item.id, removeRun(run.id))} />}
      </div>
    </form>
  );
}

/** One time around, on one line of the log. */
function RunRow({ run, movie, onEdit }: { run: Run; movie: boolean; onEdit: () => void }) {
  const facts = joined(run.edition, run.timeMins > 0 && hours(run.timeMins), place(run), company(run));
  return (
    <div className={css.run}>
      <span className={css.number} data-open={!run.finishedAt || undefined} aria-hidden="true">
        {run.number}
      </span>
      <span className={css.entry}>
        <span className="visually-hidden">{t().detail.timeN(run.number)}: </span>
        <strong>{movie && run.finishedAt ? longDate(run.finishedAt) : runDates(run)}</strong>
        {facts && <span>{facts}</span>}
        {run.notes && <em>{run.notes}</em>}
      </span>
      <IconButton icon="edit" label={movie ? t().common.edit : t().detail.notes} onClick={onEdit} />
    </div>
  );
}

/** The same under its own heading, on a page with other things. Nothing before the first time. */
export const Log = ({ item }: { item: MediaItem }) =>
  item.runs.length > 0 && (
    <section>
      <h3>{t().detail.runs[mediumOf(item)]}</h3>
      <Runs item={item} />
    </section>
  );

/** The first page of a movie: what it is about, then every time you saw it. */
export function Viewings(props: { item: MediaItem; logging: boolean; onLogged: () => void }) {
  const about = useMovieAbout(props.item);
  return (
    <div className={css.stack}>
      <About text={about} />
      <Runs {...props} />
    </div>
  );
}

export function Runs({ item, logging = false, onLogged = () => {} }: { item: MediaItem; logging?: boolean; onLogged?: () => void }) {
  const [editing, setEditing] = useState<string | null>(null);
  const movie = isMovie(item);
  return (
    <div className={css.stack}>
      {!item.runs.length && !logging && <p>{movie ? t().detail.notWatched : t().detail.notStarted}</p>}
      {logging && <ViewingForm item={item} onDone={onLogged} />}
      {item.runs.length > 0 && (
        <Paper className={css.log}>
          <Tape tone={TAPE_OF[categoryOf(item)]} tilt={-3} />
          <ol>
            {[...item.runs].reverse().map((run) => (
              <li key={run.id}>
                {editing !== run.id ? (
                  <RunRow run={run} movie={movie} onEdit={() => setEditing(run.id)} />
                ) : movie ? (
                  <ViewingForm item={item} run={run} onDone={() => setEditing(null)} />
                ) : (
                  <NotesForm item={item} run={run} onDone={() => setEditing(null)} />
                )}
              </li>
            ))}
          </ol>
        </Paper>
      )}
    </div>
  );
}
