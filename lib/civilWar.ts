import City from '@civ-clone/core-city/City';
import { Game } from '@civ-clone/core-game';
import Gold from '@civ-clone/base-city-yield-gold/Gold';
import LandMass from '@civ-clone/core-world/LandMass';
import { Palace } from '@civ-clone/library-city/CityImprovements';
import Player from '@civ-clone/core-player/Player';
import civ1Distance from '@civ-clone/civ1-world/lib/civ1Distance';
import isBarbarian from '@civ-clone/base-civilization-barbarian/isBarbarian';
import isHuman from '@civ-clone/civ1-difficulty/isHuman';
import { rank } from '@civ-clone/core-power/lib/rank';

// Civilization's civil war (civd `CAPTURE.C` `capunit` ~40 and `CIVWAR.C`, v474.05; civ-clone/web-renderer#125), on
//  `base-civil-war`. v474.05 numbers its civilizations 1 to 7 and splits one only into a number with no cities and no
//  units; here there are no numbers, so the rebels can be added while a civilization is left for them to be.

/** How much gold `player` has. */
export const goldOf = (game: Game, player: Player): number =>
  game.playerTreasuries
    .getByPlayer(player)
    .find((treasury) => treasury.yield() === Gold)
    ?.value() ?? 0;

/** Whether `city` has its Palace standing. */
export const hasPalace = (game: Game, city: City): boolean =>
  game.cityImprovements
    .getByCity(city)
    .some((improvement) => improvement instanceof Palace);

/**
 * The civilizations from the strongest down, as `rate_civs` ranks them (`TURN.C` ~388, civ1-power's `Rank` rules),
 *  with `city` counted as `loser`'s rather than `captor`'s. v474.05 rates everyone as the turn begins, so when a
 *  capital falls the ratings still have it with the civilization that lost it; here the rank is read as it stands,
 *  so the capital's citizens (`citizens[i] << 3`) are put back. The barbarians aren't rated.
 */
export const captureRankings = (
  game: Game,
  city: City,
  captor: Player,
  loser: Player
): Player[] => {
  const citizens = game.cityGrowth.getByCity(city).size() << 3,
    players = game.players
      .entries()
      .filter((player: Player): boolean => !isBarbarian(player));

  // A loser the capture has already defeated is no longer among the players.
  if (!players.includes(loser) && !isBarbarian(loser)) {
    players.push(loser);
  }

  return players
    .map((player: Player, index: number) => ({
      player,
      index,
      score:
        rank(player, game.rules) +
        (player === loser ? citizens : 0) -
        (player === captor ? citizens : 0),
    }))
    .sort((a, b) => b.score - a.score || a.index - b.index)
    .map(({ player }) => player);
};

/** Whether `loser` ranks above `other` as `city` falls (`nation_ratings[other] < nation_ratings[loser]`). */
export const outranks = (
  game: Game,
  city: City,
  captor: Player,
  loser: Player,
  other: Player
): boolean => {
  const rankings = captureRankings(game, city, captor, loser);

  return (
    rankings.includes(other) &&
    rankings.indexOf(loser) < rankings.indexOf(other)
  );
};

/**
 * Whether `loser` outranks the person playing (`nation_ratings[civnow] < nation_ratings[old]`), whoever took the city.
 *  v474.05 has one person; with more than one playing, the weakest of them, and with none, no empire splits.
 */
export const outranksThePerson = (
  game: Game,
  city: City,
  captor: Player,
  loser: Player
): boolean => {
  const rankings = captureRankings(game, city, captor, loser),
    people = rankings.filter((player: Player): boolean =>
      isHuman(player, game.clients)
    );

  return (
    people.length > 0 &&
    rankings.indexOf(loser) < rankings.indexOf(people[people.length - 1])
  );
};

/**
 * `central_city` (`CIVWAR.C` ~200): the city with the least total distance to all of `cities`, the first on a tie;
 *  `null` with none.
 */
export const centralCity = (cities: City[]): City | null => {
  let best: City | null = null,
    bestTotal = 0x7fff;

  cities.forEach((city: City): void => {
    const total = cities.reduce(
      (sum: number, other: City): number =>
        sum + civ1Distance(city.tile(), other.tile()),
      0
    );

    if (total < bestTotal) {
      bestTotal = total;
      best = city;
    }
  });

  return best;
};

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
export const rebelCitiesOf = (
  game: Game,
  loser: Player,
  lost: City
): City[] => {
  const sizeOf = (city: City): number => game.cityGrowth.getByCity(city).size(),
    cities = game.cities
      .entries()
      .filter(
        (city: City): boolean =>
          !city.destroyed() && (city === lost || city.player() === loser)
      ),
    landMassOf = (city: City): LandMass | null =>
      game.landMasses.getByTile(city.tile()),
    sizes = new Map<LandMass | null, number>(),
    capital = landMassOf(lost);

  cities.forEach((city: City): void => {
    const landMass = landMassOf(city);

    sizes.set(landMass, (sizes.get(landMass) ?? 0) + sizeOf(city));
  });

  const order = [
      ...game.landMasses.entries(),
      ...(sizes.has(null) ? [null] : []),
    ].filter((landMass) => (sizes.get(landMass) ?? 0) !== 0),
    rebelLandMasses = new Set<LandMass | null>();

  let loyal = sizes.get(capital) ?? 0,
    rebel = 0;

  order.forEach((landMass): void => {
    const size = sizes.get(landMass)!;

    if (rebel > loyal || landMass === capital) {
      if (landMass !== capital) {
        loyal += size;
      }

      return;
    }

    rebel += size;
    rebelLandMasses.add(landMass);
  });

  // The loyal side always keeps a city: the one nearest the capital, the earliest of two as near, when the rebels
  //  would have taken them all. v474.05 lets them, and then removes the civilization that has none (`kill_civ`), so a
  //  capital that outgrew the rest of its empire, or stood alone on its island, ended its civilization.
  const others = cities.filter((city: City): boolean => city !== lost),
    leavingOne = (picked: City[]): City[] => {
      if (picked.length < others.length) {
        return picked;
      }

      const nearest = others.reduce(
        (nearest: City | null, city: City): City | null =>
          nearest === null ||
          civ1Distance(lost.tile(), city.tile()) <
            civ1Distance(lost.tile(), nearest.tile())
            ? city
            : nearest,
        null
      );

      return picked.filter((city: City): boolean => city !== nearest);
    };

  if (rebel * 2 > loyal && rebel <= loyal) {
    return leavingOne(
      others.filter((city: City): boolean =>
        rebelLandMasses.has(landMassOf(city))
      )
    );
  }

  const total = cities.reduce(
      (sum: number, city: City): number => sum + sizeOf(city),
      0
    ),
    remaining = [...others],
    chosen: City[] = [];

  rebel = 0;

  while (rebel * 3 < total) {
    let farthest: City | null = null,
      maximum = 1;

    remaining.forEach((city: City): void => {
      const distance = civ1Distance(lost.tile(), city.tile());

      if (distance > maximum) {
        maximum = distance;
        farthest = city;
      }
    });

    if (farthest === null) {
      break;
    }

    rebel += sizeOf(farthest);
    chosen.push(farthest);
    remaining.splice(remaining.indexOf(farthest), 1);
  }

  return leavingOne(chosen);
};
