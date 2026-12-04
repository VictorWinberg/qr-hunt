const { v4: uuidv4 } = require("uuid");

const MAX_QRCODES_PER_REQUEST = 100;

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
   *     summary: Generate new QRCodes
   *     tags:
   *       - QRCode
   *     requestBody:
   *       content:
   *         application/json:
   *           schema:
   *             type: object
   *             properties:
   *               count:
   *                 type: integer
   *                 minimum: 1
   *                 maximum: 100
   *                 default: 1
   *     responses:
   *       200:
   *         content:
   *           application/json:
   *             schema:
   *               type: array
   *               items:
   *                 $ref: '#/components/schemas/QRCode'
   *       400:
   *         description: count is not an integer between 1 and 100
   */

  app.post("/api/qrcodes", isLoggedIn, isAdmin, async (req, res, next) => {
    const { user = {}, body = {} } = req;
    const { count = 1 } = body;
    if (
      !Number.isInteger(count) ||
      count < 1 ||
      count > MAX_QRCODES_PER_REQUEST
    ) {
      return res
        .status(400)
        .send(`count must be an integer, 1 - ${MAX_QRCODES_PER_REQUEST}`);
    }

    const uuids = Array.from({ length: count }, () => uuidv4());
    const { qrcodes, err } = await QRCode.createMany(user.id, uuids);
    if (err) return next(err);
    return res.send(qrcodes);
  });
};
