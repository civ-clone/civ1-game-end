import { Grassland } from '@civ-clone/civ1-world/Terrains';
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
  cityOn = (tile: Tile) => ({ tile: () => tile } as unknown as City),
  unitOn = (tile: Tile) => ({ tile: () => tile } as unknown as Unit),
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
describe('respawnSite', (): void => {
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
          units: inColumn(30).map(unitOn),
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
