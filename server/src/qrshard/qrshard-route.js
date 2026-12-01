const { distance } = require("../utils");

const qr_spot_distance = 100; // in meters
const max_comment_length = 255;

module.exports = ({ app, db, isLoggedIn }) => {
  const QRShard = require("./qrshard-model")(db);
  const QRSpot = require("../qrspot/qrspot-model")(db);

  /**
   * @swagger
   * /qrshards:
   *   post:
   *     summary: Create a new QRShard
   *     tags:
   *       - QRShard
   *     requestBody:
   *       content:
   *         application/json:
   *           schema:
   *             $ref: '#/components/schemas/QRShard'
   *     responses:
   *       200:
   *         content:
   *           application/json:
   *             schema:
   *               $ref: '#/components/schemas/QRShard'
   */

  app.post("/api/qrshards", isLoggedIn, async (req, res, next) => {
    const { body, user = {} } = req;

    if (process.env.NODE_ENV === "production") {
      const { qrspot, err } = await QRSpot.getById(body.qrspot_id);
      if (err) return next(err);
      if (distance(body.user_coords, qrspot) > qr_spot_distance) {
        return res
          .status(403)
          .send(
            `Forbidden, distance to location is greater than ${qr_spot_distance}m`
          );
      }
    }

    const { qrshard, err } = await QRShard.create(user.id, body);
    if (err) return next(err);
    if (!qrshard) return res.status(403).send("Forbidden, already exists");
    return res.send(qrshard);
  });

  /**
   * @swagger
   * /qrshards/{id}:
   *   put:
   *     summary: Update a QRShard
   *     tags:
   *       - QRShard
   *     parameters:
   *       - in: path
   *         name: id
   *         schema:
   *           type: integer
   *         required: true
   *     requestBody:
   *       content:
   *         application/json:
   *           schema:
   *             type: object
   *             properties:
   *               comment:
   *                 type: string
   *     responses:
   *       200:
   *         content:
   *           application/json:
   *             schema:
   *               $ref: '#/components/schemas/QRShard'
   */

  app.put("/api/qrshards/:id", isLoggedIn, async (req, res, next) => {
    const { params, body, user = {} } = req;
    const id = Number(params.id);
    const comment = typeof body.comment === "string" ? body.comment.trim() : "";
    if (!Number.isInteger(id)) return res.status(400).send("Invalid id");
    if (!comment || comment.length > max_comment_length) {
      return res
        .status(400)
        .send(`Comment must be 1-${max_comment_length} characters`);
    }

    const { qrshard, err } = await QRShard.update(user.id, id, { comment });
    if (err) return next(err);
    if (!qrshard) return res.sendStatus(404);
    return res.send(qrshard);
  });

  /**
   * @swagger
   * /qrspots/{id}/comments:
   *   get:
   *     summary: Get the comments left on a QRSpot, and the user's shard that can be reviewed
   *     tags:
   *       - QRShard
   *     parameters:
   *       - in: path
   *         name: id
   *         schema:
   *           type: integer
   *         required: true
   *     responses:
   *       200:
   *         content:
   *           application/json:
   *             schema:
   *               type: object
   *               properties:
   *                 reviewable:
   *                   type: object
   *                   nullable: true
   *                   properties:
   *                     id:
   *                       type: integer
   *                 comments:
   *                   type: array
   *                   items:
   *                     type: object
   *                     properties:
   *                       id:
   *                         type: integer
   *                       comment:
   *                         type: string
   *                       username:
   *                         type: string
   *                       created_at:
   *                         type: string
   */

  app.get("/api/qrspots/:id/comments", isLoggedIn, async (req, res, next) => {
    const { params, user = {} } = req;
    const id = Number(params.id);
    if (!Number.isInteger(id)) return res.status(400).send("Invalid id");

    const { comments, err } = await QRShard.getCommentsByQRSpot(id);
    if (err) return next(err);

    const review = await QRShard.getReviewable(user.id, id);
    if (review.err) return next(review.err);

    return res.send({ comments, reviewable: review.reviewable });
  });
};
