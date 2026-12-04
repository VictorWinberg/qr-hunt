/**
 * @swagger
 * components:
 *   schemas:
 *     Rewind:
 *       properties:
 *         year:
 *           type: integer
 *         years:
 *           type: array
 *           items:
 *             type: integer
 *         is_complete:
 *           type: boolean
 *         low_activity:
 *           type: boolean
 *         shards:
 *           type: integer
 *         rank:
 *           type: integer
 *         players:
 *           type: integer
 *         distinct_spots:
 *           type: integer
 *         longest_streak:
 *           type: integer
 *         distance:
 *           type: integer
 *           description: Metres between consecutive collected spots
 *         spots_created:
 *           type: integer
 *         collected_by_others:
 *           type: integer
 *         player_type:
 *           type: string
 */

const { TZ } = require("../dayjs");

// created_at is a timestamp without time zone, written by NOW() in the
// database session's time zone. Read it back in that zone and move it to ours.
const local = column =>
  `((${column} AT TIME ZONE current_setting('TimeZone')) AT TIME ZONE '${TZ}')`;

const inYear = (column, param) => `
  ${local(column)} >= make_timestamp(${param}, 1, 1, 0, 0, 0)
  AND ${local(column)} < make_timestamp(${param} + 1, 1, 1, 0, 0, 0)`;

module.exports = db => ({
  getShards: async (userId, year) => {
    const sql = `
        SELECT to_char(${local("qrshards.created_at")},
            'YYYY-MM-DD"T"HH24:MI:SS') AS local_at,
          qrshards.qrspot_id, qrspots.title, qrspots.lat, qrspots.lng
        FROM qrshards
        LEFT JOIN qrspots ON qrspots.id = qrshards.qrspot_id
        WHERE qrshards.user_id = $1 AND ${inYear("qrshards.created_at", "$2")}
        ORDER BY qrshards.created_at, qrshards.id`;

    const { rows, err } = await db.query(sql, [userId, year]);
    return { shards: rows, err };
  },

  getRank: async (userId, year) => {
    const sql = `
        WITH counts AS (
          SELECT user_id, COUNT(*) AS shards
          FROM qrshards
          WHERE user_id IS NOT NULL AND ${inYear("created_at", "$2")}
          GROUP BY user_id
        )
        SELECT CAST(COUNT(*) AS int) AS players,
          CAST(1 + COUNT(*) FILTER (
            WHERE shards > (SELECT shards FROM counts WHERE user_id = $1)
          ) AS int) AS rank
        FROM counts`;

    const { rows, err } = await db.query(sql, [userId, year]);
    return { ...rows[0], err };
  },

  getCreated: async (userId, year) => {
    const sql = `
        SELECT
          (SELECT CAST(COUNT(*) AS int)
            FROM qrspots
            WHERE owner_id = $1 AND ${inYear("created_at", "$2")}
          ) AS spots_created,
          (SELECT CAST(COUNT(*) AS int)
            FROM qrshards
            JOIN qrspots ON qrspots.id = qrshards.qrspot_id
            WHERE qrspots.owner_id = $1
            AND qrshards.user_id IS DISTINCT FROM $1
            AND ${inYear("qrshards.created_at", "$2")}
          ) AS collected_by_others`;

    const { rows, err } = await db.query(sql, [userId, year]);
    return { ...rows[0], err };
  },

  getYears: async userId => {
    const sql = `
        SELECT DISTINCT
          CAST(EXTRACT(YEAR FROM ${local("created_at")}) AS int) AS year
        FROM qrshards
        WHERE user_id = $1
        ORDER BY year DESC`;

    const { rows, err } = await db.query(sql, [userId]);
    return { years: rows.map(({ year }) => year), err };
  }
});
