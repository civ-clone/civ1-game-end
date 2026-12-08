import {
  CIVIL_WAR_COMPUTER_RULE,
  CIVIL_WAR_OUTRANKS_PERSON_RULE,
  CIVIL_WAR_RULE,
  CIVIL_WAR_WHOSE_RULES,
} from '../RuleIds';
import { Land, Water } from '@civ-clone/core-terrain/Types';
import {
  centralCity,
  outranks,
  outranksThePerson,
  rebelCitiesOf,
} from '../lib/civilWar';
import { AIClient } from '@civ-clone/core-ai-client/AIClient';
import Added from '@civ-clone/core-player/Rules/Added';
import Advance from '@civ-clone/core-science/Advance';
import Barbarian from '@civ-clone/base-civilization-barbarian/Barbarian';
import Captured from '@civ-clone/core-city/Rules/Captured';
import City from '@civ-clone/core-city/City';
import CityGrowth from '@civ-clone/core-city-growth/CityGrowth';
import CityImprovement from '@civ-clone/core-city-improvement/CityImprovement';
import Civilization from '@civ-clone/core-civilization/Civilization';
import Client from '@civ-clone/core-client/Client';
import Contact from '@civ-clone/base-diplomacy-interaction-contact/Contact';
import Vendetta from '@civ-clone/library-diplomacy/Declarations/Vendetta';
import { hasVendetta } from '@civ-clone/library-diplomacy/lib/holds';
import Created from '@civ-clone/core-city-improvement/Rules/Created';
import Effect from '@civ-clone/core-rule/Effect';
import { Game } from '@civ-clone/core-game';
import Generator from '@civ-clone/core-world-generator/Generator';
import Gold from '@civ-clone/base-city-yield-gold/Gold';
import Government from '@civ-clone/core-government/Government';
import Leader from '@civ-clone/core-civilization/Leader';
import { Palace } from '@civ-clone/library-city/CityImprovements';
import Player from '@civ-clone/core-player/Player';
import PlayerGovernment from '@civ-clone/core-government/PlayerGovernment';
import PlayerResearch from '@civ-clone/core-science/PlayerResearch';
import PlayerTreasury from '@civ-clone/core-treasury/PlayerTreasury';
import Rank from '@civ-clone/core-power/Rules/Rank';
import Research from '@civ-clone/core-science/Yields/Research';
import { Revolt } from '@civ-clone/civ1-unit/lib/revolt';
import Terrain from '@civ-clone/core-terrain/Terrain';
import Unit from '@civ-clone/core-unit/Unit';
import World from '@civ-clone/core-world/World';
import addPlayerHoldingOff from '@civ-clone/base-game-end/lib/addPlayerHoldingOff';
import civilWarRules from '../Rules/CivilWar/civilWar';
import { expect } from 'chai';

// civ-clone/web-renderer#125: v474.05's civil war (civd `CAPTURE.C` `capunit` ~40, `CIVWAR.C`).

// Toy civilizations, with a leader each.
const civilizations = new Map<string, typeof Civilization>(),
  leaders = new Map<typeof Civilization, typeof Leader>();

['Reds', 'Oranges', 'Yellows', 'Greens'].forEach((name) => {
  const CivilizationType = class extends Civilization {},
    LeaderType = class extends Leader {
      static civilization(): typeof Civilization {
        return CivilizationType;
      }
    };

  Object.defineProperty(CivilizationType, 'name', { value: name });
  civilizations.set(name, CivilizationType);
  leaders.set(CivilizationType, LeaderType);
});

class Ocean extends Water {}
class Plain extends Land {}

class Warrior extends Unit {}
class Pottery extends Advance {}
class Writing extends Advance {}

class Despots extends Government {}
class Kings extends Government {}

class DrawnGenerator extends Generator {
  #rows: string[];
  #game: Game;

  constructor(rows: string[], game: Game) {
    super(rows.length, rows[0].length);

    this.#rows = rows;
    this.#game = game;
  }

  async generate(): Promise<Terrain[]> {
    return this.#rows
      .join('')
      .split('')
      .map(
        (letter: string): Terrain =>
          letter === '~'
            ? new Ocean(this.#game.rules)
            : new Plain(this.#game.rules)
      );
  }
}

const names = (cities: City[]): string[] => cities.map((city) => city.name());

const setUp = async (
  rows: string[] = Array.from({ length: 10 }, () => '..........')
) => {
  const game = new Game(),
    world = await new World(
      new DrawnGenerator(rows, game),
      game.rules,
      game.landMasses
    ).build(),
    gold = (player: Player): PlayerTreasury =>
      game.playerTreasuries
        .getByPlayer(player)
        .find((treasury) => treasury.yield() === Gold) as PlayerTreasury,
    // What each `Captured` rule after the civil war's is given, by the city's name.
    captured: string[] = [];

  game.civilizations.register(...civilizations.values());
  game.leaders.register(...leaders.values());

  game.rules.register(
    new Added(
      new Effect((player: Player): void => {
        game.playerResearch.register(
          new PlayerResearch(player, game.advances, game.rules)
        );
        game.playerTreasuries.register(
          new PlayerTreasury(player, Gold, game.cityBuilds, game.rules)
        );

        const government = new PlayerGovernment(
          player,
          game.availableGovernments,
          game.rules
        );

        government.set(new Despots());
        game.playerGovernments.register(government);
      })
    ),
    new Created(
      new Effect((improvement: CityImprovement): void =>
        game.cityImprovements.register(improvement)
      )
    ),
    // v474.05's rating, less the units: a 32nd of the gold and 8 a citizen.
    new Rank(
      new Effect(
        (player: Player): number =>
          Math.floor(gold(player).value() / 32) +
          game.cities
            .getByPlayer(player)
            .reduce(
              (total: number, city: City): number =>
                total + 8 * game.cityGrowth.getByCity(city).size(),
              0
            )
      )
    ),
    new Captured(
      new Effect((city: City): void => {
        captured.push(city.name());
      })
    ),
    ...civilWarRules(game)
  );

  const join = (name: string, human = false): Player => {
      const player = addPlayerHoldingOff(game, world, [], {
          civilization: civilizations.get(name),
        }),
        client = Object.create((human ? Client : AIClient).prototype) as Client;

      Object.assign(client, { player: () => player });
      game.clients.register(client);

      return player;
    },
    city = (player: Player, x: number, y: number, size = 1): City => {
      const city = new City(player, world.get(x, y), `${x},${y}`, game.rules),
        growth = new CityGrowth(city, game.rules);

      Object.assign(city, {
        tiles: () => ({ entries: () => world.get(x, y).getNeighbours() }),
      });
      game.cities.register(city);
      game.cityGrowth.register(growth);

      for (let i = 1; i < size; i++) {
        growth.grow();
      }

      return city;
    },
    unit = (
      Type: typeof Unit,
      player: Player,
      home: City | null,
      x: number,
      y: number
    ): Unit => {
      const unit = new Type(home, player, world.get(x, y), game.rules);

      game.units.register(unit);

      return unit;
    },
    breaksOut = (
      city: City,
      by: Player,
      from: Player,
      cause: unknown = null
    ): boolean =>
      game.rules
        .get(Captured)
        .find((rule) => rule.id() === CIVIL_WAR_RULE)!
        .validate(city, by, from, cause);

  return { breaksOut, captured, city, game, gold, join, unit, world };
};

describe('civil war: when an empire splits (capunit ~40)', (): void => {
  // A computer player with a capital of 3 and four cities of 2, 11 citizens (88), a computer player that takes the
  //  capital, and a person with nothing.
  const fiveCities = async ({ human = false } = {}) => {
    const set = await setUp(),
      { city, game, join } = set,
      loser = join('Reds', human),
      captor = join('Oranges'),
      person = join('Yellows', true),
      capital = city(loser, 0, 0, 3),
      others = [2, 4, 6, 8].map((x) => city(loser, x, 4, 2));

    new Palace(capital, game.rules);

    // As the rules see a capture, the city is the captor's already (moved here without its `Captured` rules).
    capital.transfer(captor);

    return { ...set, captor, capital, loser, others, person };
  };

  it('needs a computer loser with more than 4 cities, the one taken included, losing its Palace city by conquest', async (): Promise<void> => {
    const { breaksOut, capital, captor, loser, others } = await fiveCities();

    expect(breaksOut(capital, captor, loser)).to.equal(true);
    // Not a city without the Palace.
    expect(breaksOut(others[0], captor, loser)).to.equal(false);
    // Not a capital that was incited, or went over of its own accord (`c == 0`).
    expect(
      breaksOut(capital, captor, loser, new Revolt(capital, others[0]))
    ).to.equal(false);

    // With 4 cities, the one taken included, it doesn't.
    others[0].destroy();
    expect(breaksOut(capital, captor, loser)).to.equal(false);
  });

  it("never splits a person's empire, nor any with no person playing", async (): Promise<void> => {
    const person = await fiveCities({ human: true });

    expect(
      person.breaksOut(person.capital, person.captor, person.loser)
    ).to.equal(false);

    const set = await setUp(),
      loser = set.join('Reds'),
      captor = set.join('Oranges'),
      capital = set.city(loser, 0, 0, 3);

    [2, 4, 6, 8].forEach((x) => set.city(loser, x, 4, 2));
    new Palace(capital, set.game.rules);
    capital.transfer(captor);

    expect(set.breaksOut(capital, captor, loser)).to.equal(false);
  });

  it('needs the loser to outrank the person, whoever took the capital', async (): Promise<void> => {
    const { breaksOut, capital, captor, game, gold, loser, person } =
      await fiveCities();

    // The captor far the strongest: it makes no difference.
    gold(captor).add(32 * 1000);
    expect(breaksOut(capital, captor, loser)).to.equal(true);

    // The person level with the loser (88): listed after it, so ranked below.
    gold(person).add(32 * 88);
    expect(outranksThePerson(game, capital, captor, loser)).to.equal(true);

    // The person ahead.
    gold(person).add(32);
    expect(outranksThePerson(game, capital, captor, loser)).to.equal(false);
    expect(breaksOut(capital, captor, loser)).to.equal(false);
  });

  it('measures against the weakest of several people, and never splits the barbarians', async (): Promise<void> => {
    const { breaksOut, capital, captor, gold, join, loser, person } =
        await fiveCities(),
      stronger = join('Greens', true);

    // 88 for the loser: one person far ahead, the other behind.
    gold(stronger).add(32 * 500);
    gold(person).add(32 * 10);
    expect(breaksOut(capital, captor, loser)).to.equal(true);

    Object.assign(loser, {
      civilization: () => Object.create(Barbarian.prototype),
    });
    expect(breaksOut(capital, captor, loser)).to.equal(false);
  });

  it("rates the capital as the loser's still, as v474.05's ratings are the turn's", async (): Promise<void> => {
    const { capital, captor, game, gold, loser, others, person } =
      await fiveCities({
        human: false,
      });

    // The person took the capital itself: 3 citizens are 24, which would put the person (24 + 60) ahead of the loser
    //  (64) as things stand. Rated with the capital, the loser has 88 and the person 60.
    capital.transfer(person);
    gold(person).add(32 * 60);

    expect(outranksThePerson(game, capital, person, loser)).to.equal(true);
    expect(outranks(game, capital, person, loser, person)).to.equal(true);
    // As things stand now, without the capital put back, the person (84) is ahead of the loser (64).
    expect(outranks(game, others[0], captor, loser, person)).to.equal(false);
  });

  it('gives a rule set the two conditions to put its own in place of', (): void => {
    expect(CIVIL_WAR_WHOSE_RULES).to.deep.equal([
      CIVIL_WAR_COMPUTER_RULE,
      CIVIL_WAR_OUTRANKS_PERSON_RULE,
    ]);
  });
});

describe('civil war: the rebel cities (civil_war ~78)', (): void => {
  it('takes whole continents when the rebels then hold more than half of what the loyal side does, and no more than it', async (): Promise<void> => {
    // Continents: columns 0-3 (the capital's), 5-6, 8.
    const rows = Array.from({ length: 10 }, () => '....~..~.~'),
      { city, game, join } = await setUp(rows),
      loser = join('Reds'),
      capital = city(loser, 0, 0, 4),
      home = city(loser, 2, 4, 2),
      east = city(loser, 5, 2, 3),
      far = city(loser, 8, 6, 1);

    // Loyal 6; 5-6: 3 to the rebels; 8: the rebels hold 3, not more than 6, so 1 more. 4 × 2 > 6 and 4 ≤ 6.
    expect(names(rebelCitiesOf(game, loser, capital))).to.deep.equal(
      names([east, far])
    );
    expect(home.player()).to.equal(loser);
  });

  it('otherwise takes the farthest cities, more than 1 away, until the rebels hold a third', async (): Promise<void> => {
    const { city, game, join } = await setUp(),
      loser = join('Reds'),
      capital = city(loser, 0, 0, 3),
      near = city(loser, 1, 0, 3),
      middle = city(loser, 3, 0, 3),
      far = city(loser, 4, 4, 2),
      farther = city(loser, 5, 5, 2);

    // One continent, so the rebels hold nothing: the farthest. 13 citizens in all: 2, 2 + 2, then 2 + 2 + 3 = 7
    //  (21 ≥ 13). The nearest, 1 away, never goes.
    expect(names(rebelCitiesOf(game, loser, capital))).to.deep.equal(
      names([farther, far, middle])
    );
    expect(near.player()).to.equal(loser);
  });

  it('stops when no city is left more than 1 away, where v474.05 would not', async (): Promise<void> => {
    const { city, game, join } = await setUp(),
      loser = join('Reds'),
      capital = city(loser, 0, 0, 9);

    city(loser, 1, 0, 1);

    expect(rebelCitiesOf(game, loser, capital)).to.deep.equal([]);
  });

  // Continents: columns 0-3 (the capital's), 5-6, 8.
  const islands = Array.from({ length: 10 }, () => '....~..~.~');

  it('takes the continents only when the rebels then hold more than half of the loyal side', async (): Promise<void> => {
    const { city, game, join } = await setUp(islands),
      loser = join('Reds'),
      capital = city(loser, 0, 0, 2),
      farHome = city(loser, 3, 5, 2);

    city(loser, 5, 0, 2);

    // Loyal 4, rebels 2: exactly half, so not the continents. The farthest instead: the city on the capital's own.
    expect(names(rebelCitiesOf(game, loser, capital))).to.deep.equal(
      names([farHome])
    );
  });

  it('takes the continents when the rebels then hold as much as the loyal side', async (): Promise<void> => {
    const { city, game, join } = await setUp(islands),
      loser = join('Reds'),
      capital = city(loser, 0, 0, 2);

    city(loser, 3, 5, 2);

    const east = city(loser, 5, 0, 4);

    // Loyal 4, rebels 4. The farthest cities would have been the capital's neighbour as well.
    expect(names(rebelCitiesOf(game, loser, capital))).to.deep.equal(
      names([east])
    );
  });

  it('gives a continent to the rebels while they hold no more than the loyal side', async (): Promise<void> => {
    const { city, game, join } = await setUp(islands),
      loser = join('Reds'),
      capital = city(loser, 0, 0, 2),
      east = city(loser, 5, 0, 2),
      far = city(loser, 8, 5, 1);

    // Level at 2 each after the first, so the next is the rebels' too: 3 against 2, more than the loyal side, so not
    //  the continents. The farthest, until a third: 1, then 3, which is every other city, so the nearer stays.
    expect(names(rebelCitiesOf(game, loser, capital))).to.deep.equal(
      names([far])
    );
    expect(east.player()).to.equal(loser);
  });

  it('stops at a third of the citizens exactly', async (): Promise<void> => {
    const { city, game, join } = await setUp(),
      loser = join('Reds'),
      capital = city(loser, 0, 0, 2),
      far = city(loser, 6, 6, 2);

    city(loser, 4, 0, 1);
    city(loser, 2, 0, 1);

    // 6 citizens, and the farthest city has 2.

    expect(names(rebelCitiesOf(game, loser, capital))).to.deep.equal(
      names([far])
    );
  });

  it('leaves the loyal side a city, the nearest the capital, where v474.05 could take them all', async (): Promise<void> => {
    const { city, game, join } = await setUp(),
      loser = join('Reds'),
      capital = city(loser, 0, 0, 9),
      near = city(loser, 2, 0, 1),
      far = city(loser, 6, 6, 1);

    // 11 citizens: both others are needed, and still short of a third.
    expect(names(rebelCitiesOf(game, loser, capital))).to.deep.equal(
      names([far])
    );
    expect(near.player()).to.equal(loser);

    // With one other city there is nothing for the rebels.
    far.destroy();
    expect(rebelCitiesOf(game, loser, capital)).to.deep.equal([]);
  });

  it('leaves the loyal side a city when the capital stood alone on its continent', async (): Promise<void> => {
    const { city, game, join } = await setUp(islands),
      loser = join('Reds'),
      capital = city(loser, 0, 0, 4),
      nearer = city(loser, 5, 0, 2),
      farther = city(loser, 6, 4, 2);

    // Loyal 4, rebels 4: the whole of the other continent, but for the nearer city.
    expect(names(rebelCitiesOf(game, loser, capital))).to.deep.equal(
      names([farther])
    );
    expect(nearer.player()).to.equal(loser);
  });

  it('falls back to the farthest cities when the continents would give the rebels more than the loyal side', async (): Promise<void> => {
    const { city, game, join } = await setUp(islands),
      loser = join('Reds'),
      capital = city(loser, 0, 0, 2);

    city(loser, 5, 0, 1);
    city(loser, 6, 2, 1);

    const big = city(loser, 5, 5, 3);

    // Loyal 2, the other continent 5: too many for the continents. The farthest has 3, a third of the 7 and more.
    expect(names(rebelCitiesOf(game, loser, capital))).to.deep.equal(
      names([big])
    );
  });

  it('keeps the earlier of two cities as near the capital', async (): Promise<void> => {
    const { city, game, join } = await setUp(),
      loser = join('Reds'),
      capital = city(loser, 0, 0, 9),
      // 2 away, one of them across the edge of the map.
      first = city(loser, 8, 0, 1),
      second = city(loser, 2, 0, 1);

    expect(names(rebelCitiesOf(game, loser, capital))).to.deep.equal(
      names([second])
    );
    expect(first.player()).to.equal(loser);
  });

  it('finds the most central city, the first of two as central', async (): Promise<void> => {
    const { city, join } = await setUp(),
      loser = join('Reds'),
      cities = [city(loser, 0, 0), city(loser, 2, 0), city(loser, 4, 0)];

    expect(centralCity(cities)).to.equal(cities[1]);
    expect(centralCity(cities.slice(0, 2))).to.equal(cities[0]);
    expect(centralCity([])).to.equal(null);
  });
});

describe('civil war: the split (civil_war)', (): void => {
  const war = async ({ civilizationsLeft = true, researching = true } = {}) => {
    const set = await setUp(),
      { city, game, gold, join, unit } = set,
      loser = join('Reds'),
      captor = join('Oranges'),
      person = join('Yellows', true),
      capital = city(loser, 0, 0, 4),
      near = city(loser, 2, 0, 2),
      far = city(loser, 5, 5, 3),
      farther = city(loser, 6, 6, 3),
      edge = city(loser, 1, 1, 1),
      guard = unit(Warrior, loser, farther, 6, 6),
      // Homed with the rebels, standing with the loyal: it goes too.
      abroad = unit(Warrior, loser, far, 8, 0),
      // In a loyal city, homed with the rebels: it stays, and is rehomed.
      guest = unit(Warrior, loser, far, 2, 0),
      log: string[] = [],
      built: unknown[] = [];

    if (!civilizationsLeft) {
      game.civilizations.unregister(...game.civilizations.entries());
    }

    new Palace(capital, game.rules);
    gold(loser).add(301);
    game.playerResearch.getByPlayer(loser).addAdvance(Pottery);

    if (researching) {
      game.playerResearch.getByPlayer(loser).research(Writing);
    }

    game.playerResearch.getByPlayer(loser).add(new Research(7));
    game.playerGovernments.getByPlayer(loser).set(new Kings());

    // The city's production, as far as the rules ask of it.
    Object.assign(game.cityBuilds, {
      getByCity: (city: City) => ({
        build: (Type: unknown) => built.push([city.name(), Type]),
      }),
    });

    game.engine.on(
      'player:civil-war',
      (from: Player, rebels: Player, cities: City[]) =>
        log.push(
          `civil war ${from === loser} ${game.players.includes(rebels)} ${names(
            cities
          ).join(' ')}`
        )
    );

    capital.capture(captor);

    return {
      ...set,
      abroad,
      built,
      capital,
      captor,
      edge,
      far,
      farther,
      guard,
      guest,
      log,
      loser,
      near,
      person,
    };
  };

  it('gives the rebels their cities as they are, their units, half the gold, the government and what the loser knows', async (): Promise<void> => {
    const {
        abroad,
        built,
        captor,
        captured,
        edge,
        far,
        farther,
        game,
        gold,
        guard,
        guest,
        log,
        loser,
        near,
        person,
      } = await war(),
      [rebels] = game.players
        .entries()
        .filter((player) => ![loser, captor, person].includes(player));

    // 13 citizens: farthest first, 3 + 3 = 6, 18 ≥ 13. Told in the order the loser held them.
    expect(log).to.deep.equal(['civil war true true 5,5 6,6']);
    expect(farther.player()).to.equal(rebels);
    expect(far.player()).to.equal(rebels);
    expect(near.player()).to.equal(loser);
    expect(edge.player()).to.equal(loser);
    // No `Captured` rule ran for a rebel city: only for the capital.
    expect(captured).to.deep.equal(['0,0']);
    expect(game.cityGrowth.getByCity(farther).size()).to.equal(3);

    expect(guard.player()).to.equal(rebels);
    expect(abroad.player()).to.equal(rebels);
    expect(guest.player()).to.equal(loser);
    expect(guest.city()).to.equal(near);

    expect(gold(loser).value()).to.equal(151);
    expect(gold(rebels).value()).to.equal(150);
    expect(
      game.playerGovernments.getByPlayer(rebels).current()
    ).to.be.instanceOf(Kings);

    const research = game.playerResearch.getByPlayer(rebels);

    expect(research.completed(Pottery)).to.equal(true);
    expect(research.researching()).to.equal(Writing);
    expect(research.progress().value()).to.equal(7);

    // A computer player's, as any player added in play is: the client is the game's to give it.
    expect(game.clients.getBy('player', rebels)).to.have.length(0);
    expect(built).to.deep.equal([]);
  });

  it('gives the rebels the research so far when the loser is researching nothing', async (): Promise<void> => {
    const { captor, game, loser, person } = await war({ researching: false }),
      [rebels] = game.players
        .entries()
        .filter((player) => ![loser, captor, person].includes(player)),
      research = game.playerResearch.getByPlayer(rebels);

    expect(research.researching()).to.equal(null);
    expect(research.progress().value()).to.equal(7);
  });

  it('leaves the rebels in contact with the loser and no one else, with no treaty and a grudge', async (): Promise<void> => {
    const { captor, game, loser, person } = await war(),
      [rebels] = game.players
        .entries()
        .filter((player) => ![loser, captor, person].includes(player));

    expect(
      game.interactions
        .getByPlayers(rebels, loser)
        .map((interaction) => interaction.constructor)
    ).to.deep.equal([Contact, Vendetta]);
    // The rebels hold the grudge, against the empire they left (civ-clone/web-renderer#398).
    expect(hasVendetta(rebels, loser, game.interactions)).true;
    expect(hasVendetta(loser, rebels, game.interactions)).false;
    expect(game.interactions.getByPlayers(rebels, captor)).to.have.length(0);
    expect(game.interactions.getByPlayers(rebels, person)).to.have.length(0);
  });

  it('gives each side a Palace in its most central city, and shows the rebels their cities', async (): Promise<void> => {
    const { captor, far, farther, game, loser, near, person, world } =
        await war(),
      [rebels] = game.players
        .entries()
        .filter((player) => ![loser, captor, person].includes(player)),
      palaces = game.cityImprovements
        .getByType(Palace)
        .map((palace) => palace.city()),
      playerWorld = game.playerWorlds.getByPlayer(rebels);

    // The rebels' in 5,5 (1 from 6,6, the first of the two); the loser's in 2,0 (as near 1,1 as 1,1 is it, and the
    //  first). The capital's own is the capture's rules' to remove.
    expect(names(palaces)).to.include(far.name());
    expect(names(palaces)).to.include(near.name());

    [far, farther].forEach((city) => {
      expect(playerWorld.includes(city.tile())).to.equal(true);
      expect(
        city
          .tile()
          .getNeighbours()
          .every((tile) => playerWorld.includes(tile))
      ).to.equal(true);
    });
    expect(playerWorld.includes(world.get(0, 0))).to.equal(false);
  });

  it('with no civilization left for the rebels, has the most central city start a Palace and keeps every city', async (): Promise<void> => {
    const { built, game, log, loser, near } = await war({
      civilizationsLeft: false,
    });

    expect(log).to.deep.equal([]);
    expect(game.cities.getByPlayer(loser)).to.have.length(4);
    expect(built).to.deep.equal([[near.name(), Palace]]);
  });

  it("leaves a person's builds alone when a rule set splits their empire and no civilization is left", async (): Promise<void> => {
    const { city, game, join } = await setUp(),
      loser = join('Reds', true),
      captor = join('Oranges'),
      capital = city(loser, 0, 0, 4),
      built: unknown[] = [];

    [2, 4, 6, 8].forEach((x) => city(loser, x, 4, 2));
    new Palace(capital, game.rules);
    game.civilizations.unregister(...game.civilizations.entries());
    Object.assign(game.cityBuilds, {
      getByCity: () => ({ build: (Type: unknown) => built.push(Type) }),
    });
    // As a rule set that has anyone's empire split does (civ1-enhanced's).
    CIVIL_WAR_WHOSE_RULES.forEach((id) => game.rules.getById(id)!.disable());

    capital.capture(captor);

    expect(game.cities.getByPlayer(loser)).to.have.length(4);
    expect(built).to.deep.equal([]);
  });

  it('with no city for the rebels to take, has the most central city start a Palace too, and adds no one', async (): Promise<void> => {
    const { city, game, join } = await setUp(),
      loser = join('Reds'),
      captor = join('Oranges'),
      capital = city(loser, 2, 2, 4),
      built: unknown[] = [];

    join('Yellows', true);
    // Every other city is 1 from the capital, so none is far enough to rebel.
    [
      [1, 2],
      [3, 2],
      [2, 1],
      [2, 3],
    ].forEach(([x, y]) => city(loser, x, y, 1));
    new Palace(capital, game.rules);
    Object.assign(game.cityBuilds, {
      getByCity: (city: City) => ({
        build: (Type: unknown) => built.push([city.name(), Type]),
      }),
    });

    capital.capture(captor);

    expect(game.players.entries()).to.have.length(3);
    expect(built).to.have.length(1);
    expect((built[0] as unknown[])[1]).to.equal(Palace);
  });

  it('leaves a lost capital that starts no civil war alone', async (): Promise<void> => {
    const { city, game, join } = await setUp(),
      loser = join('Reds'),
      captor = join('Oranges'),
      capital = city(loser, 0, 0, 4),
      built: unknown[] = [];

    join('Yellows', true);
    [2, 4].forEach((x) => city(loser, x, 4, 2));
    new Palace(capital, game.rules);
    Object.assign(game.cityBuilds, {
      getByCity: () => ({ build: (Type: unknown) => built.push(Type) }),
    });

    capital.capture(captor);

    expect(game.players.entries()).to.have.length(3);
    expect(built).to.deep.equal([]);
  });
});
