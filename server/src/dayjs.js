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

function hasAnniversaryPassed(since, date = now()) {
  if (!since) return false;
  const start = parse(since);
  const years = date.year() - start.year();
  if (years < 1) return false;
  return !date.isBefore(start.add(years, "year"), "day");
}

module.exports = { dayjs, TZ, parse, now, hasAnniversaryPassed };
