import City from '@civ-clone/core-city/City';
import { Game } from '@civ-clone/core-game';
import Player from '@civ-clone/core-player/Player';
/** How much gold `player` has. */
export declare const goldOf: (game: Game, player: Player) => number;
/** Whether `city` has its Palace standing. */
export declare const hasPalace: (game: Game, city: City) => boolean;
/**
 * The civilizations from the strongest down, as `rate_civs` ranks them (`TURN.C` ~388, civ1-power's `Rank` rules),
 *  with `city` counted as `loser`'s rather than `captor`'s. v474.05 rates everyone as the turn begins, so when a
 *  capital falls the ratings still have it with the civilization that lost it; here the rank is read as it stands,
 *  so the capital's citizens (`citizens[i] << 3`) are put back. The barbarians aren't rated.
 */
export declare const captureRankings: (
  game: Game,
  city: City,
  captor: Player,
  loser: Player
) => Player[];
/** Whether `loser` ranks above `other` as `city` falls (`nation_ratings[other] < nation_ratings[loser]`). */
export declare const outranks: (
  game: Game,
  city: City,
  captor: Player,
  loser: Player,
  other: Player
) => boolean;
/**
 * Whether `loser` outranks the person playing (`nation_ratings[civnow] < nation_ratings[old]`), whoever took the city.
 *  v474.05 has one person; with more than one playing, the weakest of them, and with none, no empire splits.
 */
export declare const outranksThePerson: (
  game: Game,
  city: City,
  captor: Player,
  loser: Player
) => boolean;
/**
 * `central_city` (`CIVWAR.C` ~200): the city with the least total distance to all of `cities`, the first on a tie;
 *  `null` with none.
 */
export declare const centralCity: (cities: City[]) => City | null;
/**
 * The cities that join the rebels (`civil_war`, `CIVWAR.C` ~30 and ~78). `lost` is the capital just taken, counted
 *  with the loser's cities as it still is in v474.05, and the centre the distances are measured from.
 *
 *     l = rsz[caprg];
 *     m = 0;
 *     for (i = 0; i < 16; i++) {
 *         if (rsz[i]) {
 *             if (m > l || i == caprg) {
 *                 if (i != caprg)
 *                     l += rsz[i];
 *                 rsz[i] = 1;
 *             } else {
 *                 m += rsz[i];
 *                 rsz[i] = 2;
 *             }
 *         }
 *     }
 *     if (m * 2 > l && m <= l) {
 *         …every city on a continent marked 2 goes
 *     } else {
 *         m = 0;
 *         while (9 * m / (ratio_score + 3) < citizens[old]) {
 *             …the city farthest from the capital, more than 1 away, goes; m += its size
 *
 *  - the citizens are added up by continent; walking the continents in order, the capital's is loyal, and each other
 *    goes to the rebels unless the rebels already hold more than the loyal side;
 *  - if the rebels then hold more than half of what the loyal side holds, and no more than it, they take those
 *    continents whole;
 *  - otherwise they take the cities farthest from the capital, one at a time, until they hold a third of the
 *    citizens. `ratio_score` is never set, so `9 * m / 3`: OpenCivOne's `Secession.cs` reads the same, `i * 3`.
 *    v474.05 would go on for ever with no city left more than 1 away; here it stops.
 *
 * Either way the loyal side keeps at least one city, where v474.05's could lose them all.
 */
export declare const rebelCitiesOf: (
  game: Game,
  loser: Player,
  lost: City
) => City[];
