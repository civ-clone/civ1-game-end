import {
  CIVIL_WAR_CAPITAL_RULE,
  CIVIL_WAR_CITIES_RULE,
  CIVIL_WAR_COMPUTER_RULE,
  CIVIL_WAR_OUTRANKS_PERSON_RULE,
  CIVIL_WAR_RULE,
  REBEL_CITIES_RULE,
  SECEDED_CONTACT_RULE,
  SECEDED_GOLD_RULE,
  SECEDED_GOVERNMENT_RULE,
  SECEDED_MAP_RULE,
  SECEDED_PALACES_RULE,
  SECEDED_RESEARCH_RULE,
} from '../../RuleIds';
import {
  centralCity,
  goldOf,
  hasPalace,
  outranksThePerson,
  rebelCitiesOf,
} from '../../lib/civilWar';
import civilWar, { breaksOut } from '@civ-clone/base-civil-war/lib/civilWar';
import Captured from '@civ-clone/core-city/Rules/Captured';
import City from '@civ-clone/core-city/City';
import CivilWar from '@civ-clone/base-civil-war/Rules/CivilWar';
import Criterion from '@civ-clone/core-rule/Criterion';
import Effect from '@civ-clone/core-rule/Effect';
import { Game } from '@civ-clone/core-game';
import Gold from '@civ-clone/base-city-yield-gold/Gold';
import Government from '@civ-clone/core-government/Government';
import { Palace } from '@civ-clone/library-city/CityImprovements';
import Player from '@civ-clone/core-player/Player';
import Never from '@civ-clone/core-diplomacy/Expiries/Never';
import Priority from '@civ-clone/core-rule/Priority';
import RebelCities from '@civ-clone/base-civil-war/Rules/RebelCities';
import Research from '@civ-clone/core-science/Yields/Research';
import Rule from '@civ-clone/core-rule/Rule';
import Seceded from '@civ-clone/base-civil-war/Rules/Seceded';
import Vendetta from '@civ-clone/library-diplomacy/Declarations/Vendetta';
import isBarbarian from '@civ-clone/base-civilization-barbarian/isBarbarian';
import isHuman from '@civ-clone/civ1-difficulty/isHuman';
import { isRevolt } from '@civ-clone/civ1-unit/lib/revolt';
import makeContact from '@civ-clone/base-diplomacy-interaction-contact/makeContact';

/**
 * Where the civil war runs among a capture's rules: first, as `capunit` decides it before anything else of the
 *  capture, so before the plunder (which then reads the loser's halved gold) and before the Palace is lost.
 */
export const civilWarPriority = 900;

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
export const getRules = (game: Game): Rule<any, any>[] => {
  const rebuild = (loser: Player): void => {
    // Only a computer player's, as in v474.05, where no one else's empire splits: a person chooses their own builds,
    //  whatever rule set has their empire split.
    if (isHuman(loser, game.clients)) {
      return;
    }

    const central = centralCity(game.cities.getByPlayer(loser));

    if (central === null) {
      return;
    }

    try {
      game.cityBuilds.getByCity(central).build(Palace);
    } catch (e) {
      // Nothing to build it with: the rebuilding is left to the computer player's own choices.
    }
  };

  return [
    // `old != civnow`: a person's empire never splits. Nor the barbarians', who have no capital.
    new CivilWar(
      CIVIL_WAR_COMPUTER_RULE,
      new Effect(
        (city: City, captor: Player, loser: Player): boolean =>
          !isBarbarian(loser) && !isHuman(loser, game.clients)
      )
    ),
    new CivilWar(
      CIVIL_WAR_CAPITAL_RULE,
      new Effect((city: City): boolean => hasPalace(game, city))
    ),
    new CivilWar(
      CIVIL_WAR_CITIES_RULE,
      // The city taken is still the loser's in v474.05 (`city_count[old]`).
      new Effect(
        (city: City, captor: Player, loser: Player): boolean =>
          game.cities.getByPlayer(loser).length + 1 > 4
      )
    ),
    new CivilWar(
      CIVIL_WAR_OUTRANKS_PERSON_RULE,
      new Effect((city: City, captor: Player, loser: Player): boolean =>
        outranksThePerson(game, city, captor, loser)
      )
    ),

    new RebelCities(
      REBEL_CITIES_RULE,
      new Effect((loser: Player, lost: City): City[] =>
        rebelCitiesOf(game, loser, lost)
      )
    ),

    new Captured(
      CIVIL_WAR_RULE,
      new Priority(civilWarPriority),
      new Criterion(
        (city: City, captor: Player, loser: Player, cause: unknown): boolean =>
          !isRevolt(cause) && breaksOut(city, captor, loser, game.rules)
      ),
      new Effect((city: City, captor: Player, loser: Player): void => {
        if (
          civilWar(game, loser, city, {
            // The rebels know what the loser knows, and nothing else to start with.
            heldOff: ['civ1-science:player/added/starting-advances'],
          }) === null
        ) {
          rebuild(loser);
        }
      })
    ),

    // `money[new_civ] = money[old] / 2; money[old] -= money[new_civ];`
    new Seceded(
      SECEDED_GOLD_RULE,
      new Effect((rebels: Player, loser: Player): void => {
        const half = Math.floor(goldOf(game, loser) / 2),
          treasury = (player: Player) =>
            game.playerTreasuries
              .getByPlayer(player)
              .find((treasury) => treasury.yield() === Gold);

        treasury(loser)?.subtract(half);
        treasury(rebels)?.add(half);
      })
    ),

    // `civ_gov[new_civ] = civ_gov[old];`
    new Seceded(
      SECEDED_GOVERNMENT_RULE,
      new Effect((rebels: Player, loser: Player): void => {
        const current = game.playerGovernments.getByPlayer(loser).current();

        if (current === null) {
          return;
        }

        game.playerGovernments
          .getByPlayer(rebels)
          .set(new (current.constructor as typeof Government)());
      })
    ),

    // `civ_research_tally[new_civ] = civ_research_tally[old];`: the research so far, toward what the loser is
    //  researching, if anything (base-civil-war gives the advances).
    new Seceded(
      SECEDED_RESEARCH_RULE,
      new Effect((rebels: Player, loser: Player): void => {
        const from = game.playerResearch.getByPlayer(loser),
          to = game.playerResearch.getByPlayer(rebels),
          researching = from.researching();

        if (researching !== null) {
          try {
            to.research(researching);
          } catch (e) {
            // Not one the rebels can research: they choose their own.
          }
        }

        // Kept with nothing being researched too: an advance just gained leaves what was over, and no target.
        to.add(new Research(from.progress().value()));
      })
    ),

    // `transfer_city`'s `map_refresh(n, x, y)`: the rebels see their cities and the squares those work, which a city
    //  must know to work them. Nothing else of what the loser has explored.
    new Seceded(
      SECEDED_MAP_RULE,
      new Effect((rebels: Player, loser: Player, cities: City[]): void => {
        const playerWorld = game.playerWorlds.getByPlayer(rebels);

        cities.forEach((city: City): void =>
          playerWorld.register(city.tile(), ...city.tiles().entries())
        );
      })
    ),

    // `treaty_low(old, new_civ) |= 1; treaty_low(new_civ, old) |= 9;`: in contact, with no treaty, so at war. Nothing
    //  is set between the rebels and anyone else, whoever took the capital included: they are strangers until their
    //  units meet.
    new Seceded(
      SECEDED_CONTACT_RULE,
      new Effect((rebels: Player, loser: Player): void => {
        makeContact(game.interactions, rebels, loser, game.rules, game.turn);

        // The `8` of that `|= 9`: the rebels hold a Vendetta against the empire they left, and it holds none against
        //  them. After the government rule above, as a change of government drops the grudges a player holds.
        game.interactions.register(
          new Vendetta(rebels, loser, new Never(), game.rules)
        );
      })
    ),

    // `central_city`, for each side: the captured capital is no longer the loser's. v474.05 gives the loser's only to
    //  a computer player, the only kind that splits there; here to whichever empire a rule set lets split.
    new Seceded(
      SECEDED_PALACES_RULE,
      new Effect((rebels: Player, loser: Player): void =>
        [rebels, loser].forEach((player: Player): void => {
          const central = centralCity(game.cities.getByPlayer(player));

          if (central !== null && !hasPalace(game, central)) {
            new Palace(central, game.rules);
          }
        })
      )
    ),
  ];
};

export default getRules;
