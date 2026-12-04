const { TZ } = require("../dayjs");

// created_at is a timestamp without time zone, written by NOW() in the
// database session's time zone. Read it back in that zone and move it to ours.
const local = column =>
  `((${column} AT TIME ZONE current_setting('TimeZone')) AT TIME ZONE '${TZ}')`;

// $2 is the year
const inYear = column => `
  ${local(column)} >= make_timestamp($2, 1, 1, 0, 0, 0)
  AND ${local(column)} < make_timestamp($2 + 1, 1, 1, 0, 0, 0)`;

module.exports = db => ({
  getShards: async (userId, year) => {
    const sql = `
        SELECT to_char(${local("qrshards.created_at")},
            'YYYY-MM-DD"T"HH24:MI:SS') AS local_at,
          qrshards.qrspot_id, qrspots.title, qrspots.lat, qrspots.lng
        FROM qrshards
        LEFT JOIN qrspots ON qrspots.id = qrshards.qrspot_id
        WHERE qrshards.user_id = $1 AND ${inYear("qrshards.created_at")}
        ORDER BY qrshards.created_at, qrshards.id`;

    const { rows, err } = await db.query(sql, [userId, year]);
    return { shards: rows, err };
  },

  getSummary: async (userId, year) => {
    const sql = `
        WITH counts AS (
          SELECT user_id, COUNT(*) AS shards
          FROM qrshards
          WHERE user_id IS NOT NULL AND ${inYear("created_at")}
          GROUP BY user_id
        )
        SELECT
          (SELECT CAST(COUNT(*) AS int) FROM counts) AS players,
          (SELECT CAST(COUNT(*) + 1 AS int) FROM counts
            WHERE shards > (SELECT shards FROM counts WHERE user_id = $1)
          ) AS rank,
          (SELECT CAST(COUNT(*) AS int) FROM qrspots
            WHERE owner_id = $1 AND ${inYear("created_at")}
          ) AS spots_created,
          (SELECT CAST(COUNT(*) AS int) FROM qrshards
            JOIN qrspots ON qrspots.id = qrshards.qrspot_id
            WHERE qrspots.owner_id = $1
            AND qrshards.user_id IS DISTINCT FROM $1
            AND ${inYear("qrshards.created_at")}
          ) AS collected_by_others,
          ARRAY(
            SELECT DISTINCT
              CAST(EXTRACT(YEAR FROM ${local("created_at")}) AS int)
            FROM qrshards WHERE user_id = $1 ORDER BY 1 DESC
          ) AS years`;

    const { rows, err } = await db.query(sql, [userId, year]);
    return { summary: rows[0], err };
  }
});
