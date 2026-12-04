const dayjs = require("dayjs");
const utc = require("dayjs/plugin/utc");
const timezone = require("dayjs/plugin/timezone");
const isBetween = require("dayjs/plugin/isBetween");

dayjs.extend(utc);
dayjs.extend(timezone);
dayjs.extend(isBetween);

const TZ = "Europe/Stockholm";

function parse(date) {
  return dayjs(date).tz(TZ);
}

function now() {
  return dayjs().tz(TZ);
}

// True when `date` is on or after this calendar year's anniversary of `since`,
// at least one full year later. 29 February falls on 28 February in other years.
function hasAnniversaryPassed(since, date = now()) {
  if (!since) return false;
  const start = parse(since);
  const years = date.year() - start.year();
  if (years < 1) return false;
  return !date.isBefore(start.add(years, "year"), "day");
}

module.exports = { dayjs, TZ, parse, now, hasAnniversaryPassed };
