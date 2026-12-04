const { now } = require("../dayjs");
const rewindStats = require("./rewind-stats");

const FIRST_YEAR = 2020;

module.exports = ({ app, db, isLoggedIn }) => {
  const Rewind = require("./rewind-model")(db);

  /**
   * @swagger
   * /rewind/{year}:
   *   get:
   *     summary: Get your yearly recap
   *     tags:
   *       - Rewind
   *     parameters:
   *       - in: path
   *         name: year
   *         schema:
   *           type: integer
   *         required: true
   */

  app.get("/api/rewind/:year", isLoggedIn, async (req, res, next) => {
    const { user, params = {} } = req;
    if (!user) return res.sendStatus(401);

    const currentYear = now().year();
    const year = /^\d{4}$/.test(params.year) ? Number(params.year) : NaN;
    if (!(year >= FIRST_YEAR && year <= currentYear)) {
      return res.status(400).send("Incorrect year");
    }

    const { shards, err } = await Rewind.getShards(user.id, year);
    if (err) return next(err);
    const { summary, err: err2 } = await Rewind.getSummary(user.id, year);
    if (err2) return next(err2);

    return res.send({
      year,
      is_complete: year < currentYear,
      ...summary,
      ...rewindStats(shards, summary)
    });
  });
};
