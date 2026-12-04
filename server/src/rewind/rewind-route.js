const { now } = require("../dayjs");
const { computeStats } = require("./rewind-stats");
const playerType = require("./rewind-player-type");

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
   *     responses:
   *       200:
   *         content:
   *           application/json:
   *             schema:
   *               $ref: '#/components/schemas/Rewind'
   */

  app.get("/api/rewind/:year", isLoggedIn, async (req, res, next) => {
    const { user, params = {} } = req;
    if (!user) return res.sendStatus(401);

    const currentYear = now().year();
    const year = /^\d{4}$/.test(params.year) ? Number(params.year) : NaN;
    if (!(year >= FIRST_YEAR && year <= currentYear)) {
      return res.status(400).send("Incorrect year");
    }

    // One shared pg client: run the queries one at a time
    const shards = await Rewind.getShards(user.id, year);
    const rank = await Rewind.getRank(user.id, year);
    const created = await Rewind.getCreated(user.id, year);
    const years = await Rewind.getYears(user.id);
    const err = shards.err || rank.err || created.err || years.err;
    if (err) return next(err);

    const { shares, ...stats } = computeStats(shards.shards);
    const { spots_created, collected_by_others } = created;

    return res.send({
      year,
      years: years.years,
      is_complete: year < currentYear,
      ...stats,
      rank: stats.shards ? rank.rank : null,
      players: rank.players,
      spots_created,
      collected_by_others,
      // Too little to go on for a label
      player_type: stats.low_activity
        ? null
        : playerType({ ...stats, ...created, shares })
    });
  });
};
