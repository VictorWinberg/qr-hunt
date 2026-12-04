const { distance } = require("../utils");

// Same cut-off as the leaderboard: longer jumps are not counted as travelled
const MAX_COLLECT_DISTANCE = 10000; // 10 km
const LOW_ACTIVITY_LIMIT = 5;
const DAY_MS = 24 * 60 * 60 * 1000;

const DAY_PARTS = [
  { name: "night", from: 22, to: 5 },
  { name: "morning", from: 5, to: 11 },
  { name: "day", from: 11, to: 17 },
  { name: "evening", from: 17, to: 22 }
];

// "2026-03-14T13:37:00" (local time) => parts, without any timezone conversion
function parseLocal(localAt) {
  const [date, time] = localAt.split("T");
  const [year, month, day] = date.split("-").map(Number);
  const dayNumber = Date.UTC(year, month - 1, day) / DAY_MS;
  // ISO weekday: 1 = Monday ... 7 = Sunday
  const weekday = new Date(dayNumber * DAY_MS).getUTCDay() || 7;
  return { date, month, weekday, dayNumber, hour: Number(time.slice(0, 2)) };
}

const inHours = (hour, from, to) =>
  from < to ? hour >= from && hour < to : hour >= from || hour < to;

// Index of the highest value, earliest index wins on ties. -1 when all are zero
function maxIndex(counts) {
  return counts.reduce(
    (best, count, idx) => (count > (counts[best] || 0) ? idx : best),
    -1
  );
}

function longestStreak(dayNumbers) {
  const days = [...new Set(dayNumbers)].sort((a, b) => a - b);
  let longest = 0;
  let current = 0;
  days.forEach((day, idx) => {
    current = idx > 0 && day - days[idx - 1] === 1 ? current + 1 : 1;
    longest = Math.max(longest, current);
  });
  return longest;
}

function totalDistance(shards) {
  return shards.reduce((res, shard, idx) => {
    if (idx === 0) return res;
    const dist = distance(shards[idx - 1], shard);
    return dist > MAX_COLLECT_DISTANCE ? res : res + dist;
  }, 0);
}

const shardSummary = shard =>
  shard ? { date: shard.local_at, spot_title: shard.title || null } : null;

/**
 * Yearly stats from one user's shards.
 * @param shards rows ordered by time: { local_at, qrspot_id, title, lat, lng }
 */
function computeStats(shards) {
  const months = new Array(12).fill(0);
  const weekdays = new Array(7).fill(0);
  const hours = new Array(24).fill(0);
  const days = {};
  const spots = {};

  const parsed = shards.map(shard => parseLocal(shard.local_at));
  parsed.forEach(({ date, month, weekday, hour }, idx) => {
    months[month - 1] += 1;
    weekdays[weekday - 1] += 1;
    hours[hour] += 1;
    days[date] = (days[date] || 0) + 1;

    const { qrspot_id: id, title } = shards[idx];
    if (id == null) return; // the spot has been deleted
    spots[id] = spots[id] || { id, title, count: 0 };
    spots[id].count += 1;
  });

  const total = shards.length;
  const share = count => (total ? count / total : 0);
  const sumHours = (from, to) =>
    hours.reduce((sum, n, hour) => sum + (inHours(hour, from, to) ? n : 0), 0);

  const [favourite_spot = null] = Object.values(spots).sort(
    (a, b) => b.count - a.count || a.id - b.id
  );
  const [busiest_day = null] = Object.entries(days)
    .map(([date, count]) => ({ date, count }))
    .sort((a, b) => b.count - a.count || a.date.localeCompare(b.date));
  const [day_part] = DAY_PARTS.map(({ name, from, to }) => ({
    name,
    count: sumHours(from, to)
  })).sort((a, b) => b.count - a.count);

  return {
    shards: total,
    low_activity: total < LOW_ACTIVITY_LIMIT,
    distinct_spots: Object.keys(spots).length,
    favourite_spot,
    months,
    busiest_month: total ? maxIndex(months) + 1 : null,
    busiest_weekday: total ? maxIndex(weekdays) + 1 : null,
    busiest_day,
    favourite_hour: total ? maxIndex(hours) : null,
    day_part: total ? day_part.name : null,
    longest_streak: longestStreak(parsed.map(({ dayNumber }) => dayNumber)),
    distance: Math.round(totalDistance(shards)),
    first_shard: shardSummary(shards[0]),
    latest_shard: shardSummary(shards[total - 1]),
    // Shares used for the player type only
    shares: {
      night: share(sumHours(22, 5)),
      early: share(sumHours(5, 8)),
      weekend: share(weekdays[5] + weekdays[6]),
      distinct: share(Object.keys(spots).length),
      favourite: share(favourite_spot ? favourite_spot.count : 0)
    }
  };
}

module.exports = { computeStats, LOW_ACTIVITY_LIMIT };
