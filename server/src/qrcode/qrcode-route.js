const MAX_QRCODES_PER_REQUEST = 100;
const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;

module.exports = ({ app, db, isLoggedIn, isAdmin }) => {
  const QRCode = require("./qrcode-model")(db);

  /**
   * @swagger
   * /qrcodes:
   *   get:
   *     summary: Retrieve a list of QRCodes with the spot each one is linked to
   *     tags:
   *       - QRCode
   *     responses:
   *       200:
   *         content:
   *           application/json:
   *             schema:
   *               type: array
   *               items:
   *                 $ref: '#/components/schemas/QRCodeWithSpot'
   *               minItems: 3
   */

  app.get("/api/qrcodes", isLoggedIn, isAdmin, async (_, res, next) => {
    const { qrcodes, err } = await QRCode.getAll();
    if (err) return next(err);
    return res.send(qrcodes);
  });

  /**
   * @swagger
   * /qrcodes:
   *   post:
   *     summary: Publish new QRCodes, generated (and printed) by the client
   *     tags:
   *       - QRCode
   *     requestBody:
   *       content:
   *         application/json:
   *           schema:
   *             type: object
   *             properties:
   *               uuids:
   *                 type: array
   *                 minItems: 1
   *                 maxItems: 100
   *                 items:
   *                   type: string
   *                   format: uuid
   *     responses:
   *       200:
   *         content:
   *           application/json:
   *             schema:
   *               type: array
   *               items:
   *                 $ref: '#/components/schemas/QRCode'
   *       400:
   *         description: uuids is not a list of 1 to 100 unique uuids
   */

  app.post("/api/qrcodes", isLoggedIn, isAdmin, async (req, res, next) => {
    const { user = {}, body = {} } = req;
    const { uuids } = body;
    if (
      !Array.isArray(uuids) ||
      uuids.length < 1 ||
      uuids.length > MAX_QRCODES_PER_REQUEST ||
      new Set(uuids).size !== uuids.length ||
      !uuids.every(uuid => typeof uuid === "string" && UUID.test(uuid))
    ) {
      return res
        .status(400)
        .send(`uuids must be 1 - ${MAX_QRCODES_PER_REQUEST} unique uuids`);
    }

    const { qrcodes, err } = await QRCode.createMany(user.id, uuids);
    if (err) return next(err);
    return res.send(qrcodes);
  });
};
