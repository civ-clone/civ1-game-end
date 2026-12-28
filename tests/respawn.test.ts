import Barbarian from '@civ-clone/base-civilization-barbarian/Barbarian';
import Civilization from '@civ-clone/core-civilization/Civilization';
import { Grassland, Ocean } from '@civ-clone/civ1-world/Terrains';
import Generator from '@civ-clone/core-world-generator/Generator';
import Terrain from '@civ-clone/core-terrain/Terrain';
import City from '@civ-clone/core-city/City';
import GoodyHutRegistry from '@civ-clone/core-goody-hut/GoodyHutRegistry';
import Tile from '@civ-clone/core-world/Tile';
import Unit from '@civ-clone/core-unit/Unit';
import { expect } from 'chai';
import { lastRespawnTurn } from '../Rules/Player/respawn';
import inheritedAdvances from '../lib/inheritedAdvances';
import {
  generateGenerator,
  generateWorld,
} from '@civ-clone/core-world/tests/lib/buildWorld';
import LandMassRegistry from '@civ-clone/core-world/LandMassRegistry';
import RuleRegistry from '@civ-clone/core-rule/RuleRegistry';
import Criterion from '@civ-clone/core-rule/Criterion';
import Effect from '@civ-clone/core-rule/Effect';
import StartTileAllowed from '@civ-clone/core-world-generator/Rules/StartTileAllowed';
import TerrainFeatureRegistry from '@civ-clone/core-terrain-feature/TerrainFeatureRegistry';
import World from '@civ-clone/core-world/World';
import civ1Distance from '@civ-clone/civ1-world/lib/civ1Distance';
import respawnSite from '../lib/respawnSite';

// v474.05's own map size, so its edges are its 8 squares, all Grassland: one continent, every square worth the same.
const world = (): Promise<World> =>
    generateWorld(
      generateGenerator(50, 80, Grassland),
      new RuleRegistry(),
      new LandMassRegistry()
    ),
  // Two continents of Grassland in the sea: a large one, every square of it within 10 of its middle, and a small one of
  //  20 squares, far from it.
  onLarge = (x: number, y: number): boolean =>
    x >= 12 && x <= 20 && y >= 16 && y <= 24,
  onSmall = (x: number, y: number): boolean =>
    x >= 50 && x <= 54 && y >= 20 && y <= 23,
  twoContinents = (): Promise<World> =>
    generateWorld(
      new (class extends Generator {
        async generate(): Promise<Terrain[]> {
          return Array.from(
            { length: this.height() * this.width() },
            (_, i): Terrain => {
              const x = i % this.width(),
                y = Math.floor(i / this.width());

              return onLarge(x, y) || onSmall(x, y)
                ? new Grassland()
                : new Ocean();
            }
          );
        }
      })(50, 80),
      new RuleRegistry(),
      new LandMassRegistry()
    ),
  cityOn = (tile: Tile, destroyed = false, barbarian = false) =>
    ({
      destroyed: () => destroyed,
      tile: () => tile,
      player: () => ({
        civilization: () => (barbarian ? new Barbarian() : new Civilization()),
      }),
    } as unknown as City),
  unitOn = (tile: Tile, destroyed = false) =>
    ({ destroyed: () => destroyed, tile: () => tile } as unknown as Unit),
  hutsOn = (tiles: Tile[]) =>
    ({
      entries: () => tiles.map((tile) => ({ tile: () => tile })),
    } as unknown as GoodyHutRegistry),
  randomValues = Array.from({ length: 50 }, (_, i) => i / 50);

const site = (
  world: World,
  overrides: Partial<Parameters<typeof respawnSite>[0]> = {}
) =>
  respawnSite({
    ad: false,
    cities: [],
    goodyHuts: hutsOn([]),
    landMasses: world.landMasses(),
    randomNumberGenerator: () => 0,
    terrainFeatures: new TerrainFeatureRegistry(),
    turn: 100,
    units: [],
    ...overrides,
  });

// civ-clone/web-renderer#1647: the loop that starts a civilization (civ1-world's `pickSite`, tested there for the
//  land's worth and how the tries relax), with what a civilization coming back adds.
describe('respawnSite', function (): void {
  // Whole maps are searched, which takes longer than mocha's 2 seconds on a busy machine.
  this.timeout(20000);

  it("never comes back on a square an add-on's `StartTileAllowed` rules rule out", async (): Promise<void> => {
    const map = await world(),
      ruleRegistry = new RuleRegistry();

    // Everything west of x 40 is ruled out.
    ruleRegistry.register(
      new StartTileAllowed(
        new Criterion((tile: Tile): boolean => tile.x() < 40),
        new Effect((): boolean => false)
      )
    );

    randomValues.forEach((random) => {
      const chosen = site(map, {
        randomNumberGenerator: () => random,
        ruleRegistry,
      })!;

      expect(chosen.x() >= 40, `${chosen.x()},${chosen.y()}`).to.be.true;
    });
  });

  it('comes back at least 10 from any city, and away from the edges of the map', async (): Promise<void> => {
    const map = await world(),
      capital = map.get(40, 25);

    randomValues.forEach((random) => {
      const chosen = site(map, {
        cities: [cityOn(capital)],
        randomNumberGenerator: () => random,
      })!;

      expect(civ1Distance(chosen, capital)).to.be.at.least(10);
      expect(chosen.x()).to.be.within(8, 71);
      expect(chosen.y()).to.be.within(8, 41);
    });
  });

  it('never comes back on a hut, or on a square a unit stands on', async (): Promise<void> => {
    const map = await world(),
      inColumn = (x: number): Tile[] =>
        map.filter((tile: Tile): boolean => tile.x() !== x);

    randomValues.forEach((random) => {
      expect(
        site(map, {
          goodyHuts: hutsOn(inColumn(20)),
          randomNumberGenerator: () => random,
        })!.x()
      ).to.equal(20);
      expect(
        site(map, {
          randomNumberGenerator: () => random,
          units: inColumn(30).map((tile) => unitOn(tile)),
        })!.x()
      ).to.equal(30);
    });
  });

  it('only comes back on a continent nobody has settled after AD 1', async (): Promise<void> => {
    const map = await world(),
      cities = [cityOn(map.get(40, 25))];

    expect(site(map, { cities })).not.to.equal(null);
    expect(site(map, { ad: true, cities })).to.equal(null);
    expect(site(map, { ad: true })).not.to.equal(null);
  });

  // civ-clone/web-renderer#1756: v474.05 counts the civilizations' cities there, not the Barbarians'.
  it('after AD 1 still comes back on a continent holding only a Barbarian city, 10 from it', async (): Promise<void> => {
    const map = await world(),
      camp = map.get(40, 25);

    randomValues.forEach((random) => {
      const chosen = site(map, {
        ad: true,
        cities: [cityOn(camp, false, true)],
        randomNumberGenerator: () => random,
      })!;

      expect(chosen).not.to.equal(null);
      expect(civ1Distance(chosen, camp)).to.be.at.least(10);
    });
  });

  it('after AD 1 comes back on the continent with no city, not the one with', async (): Promise<void> => {
    const map = await twoContinents(),
      cities = [cityOn(map.get(16, 20))];

    randomValues.forEach((random) => {
      const chosen = site(map, {
        ad: true,
        cities,
        randomNumberGenerator: () => random,
      })!;

      expect(onSmall(chosen.x(), chosen.y())).to.equal(true);
    });
  });

  it('asks a continent for less room as the game goes on: one square fewer each 16 turns', async (): Promise<void> => {
    const map = await twoContinents(),
      cities = [cityOn(map.get(16, 20))],
      onSmallAt = (turn: number): boolean[] =>
        randomValues.map((random) => {
          const chosen = site(map, {
            cities,
            randomNumberGenerator: () => random,
            turn,
          })!;

          return onSmall(chosen.x(), chosen.y());
        });

    // The large continent's squares are at most 6 from its city, so they will do once the 10 asked has relaxed by 4.
    //  At the start a continent is asked for 32 squares, 12 more than the small one has: the large one comes first.
    expect(onSmallAt(0)).to.not.include(true);
    // 127 turns in it still asks for 25, 5 more than it has.
    expect(onSmallAt(127)).to.not.include(true);
    // From turn 144 it asks for 23, 3 more: the small continent comes first.
    expect(onSmallAt(144)).to.not.include(false);
    // And from turn 192 for 20, when it will do at once.
    expect(onSmallAt(192)).to.not.include(false);
  });

  it('takes no notice of a city or a unit that has been destroyed', async (): Promise<void> => {
    const map = await world(),
      ruin = map.get(40, 25),
      inColumn = (x: number): Tile[] =>
        map.filter((tile: Tile): boolean => tile.x() !== x);

    // A razed city doesn't make its continent a settled one, and its square can be taken.
    expect(
      site(map, {
        ad: true,
        cities: [cityOn(ruin, true)],
        units: map
          .filter((tile: Tile): boolean => tile !== ruin)
          .map((tile) => unitOn(tile)),
      })
    ).to.equal(ruin);
    // Nor do dead units hold their squares.
    expect(
      new Set(
        randomValues.map((random) =>
          site(map, {
            randomNumberGenerator: () => random,
            units: inColumn(30).map((tile) => unitOn(tile, true)),
          })!.x()
        )
      ).size
    ).to.be.above(1);
  });

  it('has nowhere with no land at all', (): void => {
    expect(
      respawnSite({
        ad: false,
        cities: [],
        goodyHuts: hutsOn([]),
        landMasses: [],
        randomNumberGenerator: () => 0,
        terrainFeatures: new TerrainFeatureRegistry(),
        turn: 100,
        units: [],
      })
    ).to.equal(null);
  });
});

describe('lastRespawnTurn', (): void => {
  it('is 350 on Chieftain, 50 fewer a level, to 150 on Emperor', (): void => {
    expect([0, 1, 2, 3, 4].map(lastRespawnTurn)).to.deep.equal([
      350, 300, 250, 200, 150,
    ]);
  });
});

describe('inheritedAdvances', (): void => {
  // Players as strings, advances as strings: what each knows is all the rule reads.
  const knows: { [player: string]: string[] } = {
      Dom: ['Alphabet', 'Bronze Working', 'Masonry'],
      Rome: ['Alphabet', 'Ceremonial Burial', 'Masonry'],
      Zulu: ['Ceremonial Burial', 'Pottery'],
      Greece: [],
    },
    completed = (player: string): string[] => knows[player],
    human = (player: string): boolean => player === 'Dom';

  it('with a person playing, is what they know that another civilization also knows', (): void => {
    expect(
      inheritedAdvances(['Dom', 'Rome', 'Zulu', 'Greece'], human, completed)
    ).to.deep.equal(['Alphabet', 'Masonry']);
  });

  it('with no human seat, is what any two civilizations know (civ-clone/web-renderer#609)', (): void => {
    expect(
      inheritedAdvances(['Rome', 'Zulu', 'Greece'], () => false, completed)
    ).to.deep.equal(['Ceremonial Burial']);
  });

  it('is nothing when nobody shares an advance, or there is nobody', (): void => {
    expect(
      inheritedAdvances(['Zulu', 'Greece'], () => false, completed)
    ).to.deep.equal([]);
    expect(inheritedAdvances([], () => false, completed)).to.deep.equal([]);
  });

  it('with a person, two computer civilizations sharing an advance the person lacks is not enough', (): void => {
    expect(
      inheritedAdvances(['Dom', 'Rome', 'Zulu'], human, (player) =>
        player === 'Dom' ? [] : knows[player]
      )
    ).to.deep.equal([]);
  });
});
