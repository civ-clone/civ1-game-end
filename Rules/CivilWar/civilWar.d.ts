import { Game } from '@civ-clone/core-game';
import Rule from '@civ-clone/core-rule/Rule';
/**
 * Where the civil war runs among a capture's rules: first, as `capunit` decides it before anything else of the
 *  capture, so before the plunder (which then reads the loser's halved gold) and before the Palace is lost.
 */
export declare const civilWarPriority = 900;
/**
 * Civilization's civil war (civd `CAPTURE.C` `capunit` ~40, `CIVWAR.C` `civil_war`, v474.05;
 *  civ-clone/web-renderer#125), on `base-civil-war`:
 *
 *     if (old != civnow) {
 *         if (((townbuf[b].buildings & HAS_PALACE) || townbuf[b].production == -1) && c == 0) {
 *             if ((townbuf[b].buildings & HAS_PALACE) && city_count[old] > 4 && nation_ratings[civnow] < nation_ratings[old]) {
 *                 if (civil_war(old) == 0) {
 *                     townbuf[b].owner = a;
 *                     r = central_city(old);
 *                     townbuf[r].production = -1;
 *                     townbuf[b].owner = old;
 *                 }
 *
 * When a computer player with more than 4 cities loses its capital by conquest (`c == 0`: not to an incitement, nor a
 *  city going over of its own accord) and outranks the person playing, whoever took it, its empire splits. The rebels
 *  are a new civilization: they take the cities `RebelCities` picks, with everything in them, the units there and
 *  those homed there, half the gold, the government, what the loser knows and its research so far, and each side's
 *  Palace goes to its most central city. They are in contact with the loser and have no treaty with it, so at war;
 *  with everyone else they are strangers.
 *
 * With no civilization left for the rebels to be, or no city for them to take, the loser's most central city starts
 *  building a Palace instead (`production = -1`). That is only when the empire would have split, and only for a
 *  computer player: any other lost capital is left to its player.
 */
export declare const getRules: (game: Game) => Rule<any, any>[];
export default getRules;
