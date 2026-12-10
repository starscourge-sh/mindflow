// Opening and changing what is on the Calendar: a thing opened every way in Month, Week and Day, its rows, what stays
// put under the pointer, the popover leaving and on its spring, the paths that go wrong, and one floating thing at a
// time. The parts of qa/cal-add.mjs that are about a thing once it is there, run on their own launch so each probe stays
// well inside solo.sh's ten minutes (6 Dec). Each part is described at the top of qa/cal-add.mjs.
process.env.PART ??= 'open,rows,put,leave,spring,unhappy,quiet'
await import('./cal-add.mjs')
