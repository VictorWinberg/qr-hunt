const { distance } = require("../utils");

const MAX_COLLECT_DISTANCE = 10000; // 10 km, same cut-off as the leaderboard
const LOW_ACTIVITY_LIMIT = 5;
const DAY_MS = 24 * 60 * 60 * 1000;
const DAY_PARTS = {
  night: [22, 5],
  morning: [5, 11],
  day: [11, 17],
  evening: [17, 22]
};

const inHours = (hour, [from, to]) =>
  from < to ? hour >= from && hour < to : hour >= from || hour < to;

// Highest count first, earliest key wins on ties
const top = counts => Object.entries(counts).sort((a, b) => b[1] - a[1])[0];

/**
 * Yearly stats from one user's shards.
 * @param shards rows ordered by time: { local_at, qrspot_id, title, lat, lng }
 */
module.exports = (shards, { collected_by_others }) => {
  // local_at is local time already: read it as UTC to avoid any conversion
  const rows = shards.map(shard => {
    const date = new Date(`${shard.local_at}Z`);
    return {
      ...shard,
      date: shard.local_at.slice(0, 10),
      month: date.getUTCMonth(),
      weekday: date.getUTCDay() || 7, // ISO: 1 = Monday ... 7 = Sunday
      hour: date.getUTCHours(),
      day: Math.floor(date / DAY_MS)
    };
  });
  const total = rows.length;
  if (!total) return { shards: 0, low_activity: true, rank: null };

  const tally = key =>
    rows.reduce((res, row) => {
      if (row[key] != null) res[row[key]] = (res[row[key]] || 0) + 1;
      return res;
    }, {});
  const hoursIn = range => rows.filter(row => inHours(row.hour, range)).length;
  const share = count => count / total;

  const months = tally("month");
  const weekdays = tally("weekday");
  const spots = tally("qrspot_id"); // deleted spots have no id and are skipped
  const distinct_spots = Object.keys(spots).length;
  const [spotId, spotCount = 0] = top(spots) || [];
  const [date, count] = top(tally("date"));

  let streak = 0;
  let longest_streak = 0;
  [...new Set(rows.map(row => row.day))].forEach((day, idx, days) => {
    streak = day - days[idx - 1] === 1 ? streak + 1 : 1;
    longest_streak = Math.max(longest_streak, streak);
  });

  // Playful label for the year. First match wins. The thresholds are a first
  // guess: tune them here.
  const types = {
    architect: collected_by_others >= 20 && collected_by_others > total,
    "night-owl": share(hoursIn([22, 5])) >= 0.4,
    "early-bird": share(hoursIn([5, 8])) >= 0.4,
    streaker: longest_streak >= 14,
    explorer: distinct_spots >= 20 && share(distinct_spots) >= 0.7,
    regular: share(spotCount) >= 0.3,
    "weekend-warrior": share((weekdays[6] || 0) + (weekdays[7] || 0)) >= 0.6,
    hunter: true
  };
  const low_activity = total < LOW_ACTIVITY_LIMIT;
  const summary = shard => ({ date: shard.local_at, spot_title: shard.title });

  return {
    shards: total,
    low_activity,
    distinct_spots,
    favourite_spot: spotId && {
      id: Number(spotId),
      title: rows.find(row => String(row.qrspot_id) === spotId).title,
      count: spotCount
    },
    months: Array.from({ length: 12 }, (_, month) => months[month] || 0),
    busiest_month: Number(top(months)[0]) + 1,
    busiest_weekday: Number(top(weekdays)[0]),
    busiest_day: { date, count },
    favourite_hour: Number(top(tally("hour"))[0]),
    day_part: top(
      Object.fromEntries(
        Object.entries(DAY_PARTS).map(([name, range]) => [name, hoursIn(range)])
      )
    )[0],
    longest_streak,
    distance: Math.round(
      rows.reduce((sum, row, idx) => {
        const dist = idx ? distance(rows[idx - 1], row) : 0;
        return dist > MAX_COLLECT_DISTANCE ? sum : sum + dist;
      }, 0)
    ),
    first_shard: summary(rows[0]),
    latest_shard: summary(rows[total - 1]),
    // Too little to go on for a label
    player_type: low_activity
      ? null
      : Object.keys(types).find(type => types[type])
  };
};
