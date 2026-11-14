/**
 * Words that must be quoted when used as a table or column name.
 * Not the full list of every dialect, just the ones people actually reach for
 * (`user`, `order`, `group`...). Anything not here that still collides can be
 * fixed by renaming; quoting everything would make the common case noisy.
 */
export const RESERVED_WORDS = new Set(
  `add all alter and as asc between by case check column constraint create cross current_date
  current_time current_timestamp database default delete desc distinct drop else end exists false
  foreign from full grant group having in index inner insert into is join key left like limit not
  null offset on or order outer primary references right select session set table then to true
  union unique update user using values view when where with`.split(/\s+/),
)
