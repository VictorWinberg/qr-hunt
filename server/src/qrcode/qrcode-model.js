/**
 * @swagger
 * components:
 *   schemas:
 *     QRCode:
 *       properties:
 *         uuid:
 *           type: string
 *           format: uuid
 *         owner_id:
 *           type: integer
 *     QRCodeWithSpot:
 *       allOf:
 *         - $ref: '#/components/schemas/QRCode'
 *         - type: object
 *           properties:
 *             qrspot:
 *               nullable: true
 *               description: The spot the code is linked to, null when unused
 *               type: object
 *               properties:
 *                 id:
 *                   type: integer
 *                 title:
 *                   type: string
 *                 lat:
 *                   type: number
 *                 lng:
 *                   type: number
 *                 active:
 *                   type: boolean
 *                 missing:
 *                   type: boolean
 */

module.exports = db => ({
  createMany: async (ownerId, uuids) => {
    const sql = `
      INSERT INTO qrcodes (uuid, owner_id)
      SELECT uuid, $2 FROM unnest($1::varchar[]) AS uuid
      RETURNING *`;
    const { rows, err } = await db.query(sql, [uuids, ownerId]);
    return { qrcodes: rows, err };
  },

  getAll: async () => {
    const sql = `
      SELECT
        qrcodes.*,
        CASE WHEN qrspots.id IS NULL THEN NULL ELSE json_build_object(
          'id', qrspots.id,
          'title', qrspots.title,
          'lat', qrspots.lat,
          'lng', qrspots.lng,
          'active', qrspots.active,
          'missing', qrspots.missing
        ) END AS qrspot
      FROM qrcodes
      LEFT JOIN qrspots ON qrspots.qrcode = qrcodes.uuid
      ORDER BY qrcodes.created_at DESC, qrcodes.uuid`;
    const { rows, err } = await db.query(sql);
    return { qrcodes: rows, err };
  },

  getByUUID: async uuid => {
    const sql = "SELECT * FROM qrcodes WHERE uuid = $1 LIMIT 1";
    const { rows, err } = await db.query(sql, [uuid]);
    return { qrcode: rows[0], err };
  }
});
