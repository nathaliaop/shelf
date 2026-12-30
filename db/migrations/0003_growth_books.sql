-- Books read to learn something for life, such as money or habits: neither leisure nor technical.
alter table media_items drop constraint media_items_kind_check;
alter table media_items add constraint media_items_kind_check check (kind in ('book_fiction','book_nonfiction','book_growth','book_technical','manga','tv','movie','anime_tv','anime_movie','course','game'));
