function addDays(isoDate, days) {
  const [y, m, d] = isoDate.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10);
}

function assert(cond, msg) {
  if (!cond) throw new Error(msg);
}

const WEEK1_START = "2027-01-04";
const weeks = Array.from({ length: 13 }, (_, index) => {
  const start = addDays(WEEK1_START, index * 7);
  return { index: index + 1, start, end: addDays(start, 6) };
});

assert(weeks[0].start === "2027-01-04" && weeks[0].end === "2027-01-10", "week 1 is Jan 4-10");
assert(weeks[1].start === "2027-01-11" && weeks[1].end === "2027-01-17", "week 2 is Jan 11-17");
assert(weeks[2].start === "2027-01-18" && weeks[2].end === "2027-01-24", "week 3 is Jan 18-24");
assert(weeks[12].start === "2027-03-29" && weeks[12].end === "2027-04-04", "week 13 is Mar 29-Apr 4");
assert(weeks.every((week) => new Date(`${week.start}T00:00:00Z`).getUTCDay() === 1), "weeks start Monday");
assert(weeks.every((week) => new Date(`${week.end}T00:00:00Z`).getUTCDay() === 0), "weeks end Sunday");

function activeWeek(today) {
  if (today < weeks[0].start) return { upcoming: true, week: weeks[0] };
  return { upcoming: false, week: weeks.find((week) => today >= week.start && today <= week.end) };
}

const jan1 = activeWeek("2027-01-01");
assert(jan1.upcoming && jan1.week.start === "2027-01-04", "Jan 1 is before Q1 week 1");
assert(activeWeek("2027-01-03").upcoming, "Jan 3 is still upcoming");
assert(!activeWeek("2027-01-04").upcoming && activeWeek("2027-01-04").week.index === 1, "Jan 4 starts week 1");
assert(activeWeek("2027-01-10").week.index === 1, "Jan 10 stays week 1");
assert(activeWeek("2027-01-11").week.index === 2, "Jan 11 starts week 2");
assert(!("2026-12-28" >= weeks[0].start && "2026-12-28" <= weeks[0].end), "Dec 28 is not week 1");

console.log("q1 calendar ok");
