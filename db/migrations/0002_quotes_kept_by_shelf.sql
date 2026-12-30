-- shelf is where quotes are changed. The e-reader does not undo a correction, and what was looked up is crossed out.
alter table highlights add column is_edited boolean not null default false;
alter table highlights add column is_done boolean not null default false;
