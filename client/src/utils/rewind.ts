import { now } from "@/plugins/dayjs";

const DECEMBER = 11;
const JANUARY = 0;

/** The edition to show by default: this year in December, else last year. */
export const rewindYear = () =>
  now().month() === DECEMBER ? now().year() : now().year() - 1;

/** The banner is shown while the edition is fresh: December and January. */
export const isRewindSeason = () => [DECEMBER, JANUARY].includes(now().month());
