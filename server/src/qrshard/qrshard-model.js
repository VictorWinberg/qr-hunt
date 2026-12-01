/**
 * @swagger
 * components:
 *   schemas:
 *     QRShard:
 *       properties:
 *         comment:
 *           type: string
 *         qrspot_id:
 *           type: integer
 */

const { keyValuePairs } = require("../utils");

module.exports = db => ({
  create: async (userId, qrshard) => {
    const valid = ["comment", "qrspot_id"];
    const { keys, values, indices } = keyValuePairs(valid, qrshard);
    await db.query("BEGIN TRANSACTION");

    const sql = `
        INSERT INTO qrshards ( ${keys.concat("user_id")} )
        VALUES (${indices.concat(userId)})
        RETURNING *`;

    const { rows, err } = await db.query(sql, values);

    const res = await alreadyExists(db, userId, qrshard);
    if (res.exists !== 1 || res.err) {
      await db.query("ROLLBACK");
      return { qrshard: null, err: res.err };
    }

    await db.query("COMMIT");
    return { qrshard: rows[0], err };
  },

  update: async (userId, id, qrshard) => {
    const sql = `
        UPDATE qrshards SET comment = $1
        WHERE id = $2 AND user_id = $3
        RETURNING *`;

    const { rows, err } = await db.query(sql, [qrshard.comment, id, userId]);
    return { qrshard: rows[0], err };
  },

  getCommentsByQRSpot: async qrspotId => {
    const sql = `
        SELECT qrshards.id, qrshards.comment, qrshards.created_at, users.username
        FROM qrshards
        LEFT JOIN users ON qrshards.user_id = users.id
        WHERE qrshards.qrspot_id = $1
        AND qrshards.comment IS NOT NULL AND qrshards.comment <> ''
        ORDER BY qrshards.created_at DESC
        LIMIT 50`;

    const { rows, err } = await db.query(sql, [qrspotId]);
    return { comments: rows, err };
  },

  // The user's shard for this spot from today that has no comment yet
  getReviewable: async (userId, qrspotId) => {
    const sql = `
        SELECT id FROM qrshards
        WHERE user_id = $1 AND qrspot_id = $2
        AND created_at::date = now()::date
        AND (comment IS NULL OR comment = '')
        ORDER BY created_at DESC
        LIMIT 1`;

    const { rows, err } = await db.query(sql, [userId, qrspotId]);
    return { reviewable: rows[0] || null, err };
  },

  getAll: async userId => {
    const sql = "SELECT * FROM qrshards WHERE user_id = $1";

    const { rows, err } = await db.query(sql, [userId]);
    return { qrshards: rows, err };
  },

  getByQRCode: async (userId, qrcode) => {
    const sql = `
        SELECT qrshards.* FROM qrshards
        JOIN qrspots ON qrshards.qrspot_id = qrspots.id
        WHERE user_id = $1 AND qrcode = $2
        ORDER BY qrshards.created_at DESC
        LIMIT 1`;

    const { rows, err } = await db.query(sql, [userId, qrcode]);
    return { qrshard: rows[0], err };
  }
});

const alreadyExists = async (db, userId, qrshard) => {
  const sql = `
    SELECT * FROM qrshards
    WHERE user_id = $1 AND qrspot_id = $2
    AND created_at::date = now()::date
  `;
  const { rows, err } = await db.query(sql, [userId, qrshard.qrspot_id]);
  return { exists: (rows || []).length, err };
};
