import City from '@civ-clone/core-city/City';
import RuleRegistry from '@civ-clone/core-rule/RuleRegistry';
import { GoodyHutRegistry } from '@civ-clone/core-goody-hut/GoodyHutRegistry';
import LandMass from '@civ-clone/core-world/LandMass';
import { TerrainFeatureRegistry } from '@civ-clone/core-terrain-feature/TerrainFeatureRegistry';
import Tile from '@civ-clone/core-world/Tile';
import Unit from '@civ-clone/core-unit/Unit';
export type RespawnSiteOptions = {
  cities: City[];
  goodyHuts: GoodyHutRegistry;
  landMasses: LandMass[];
  ad: boolean;
  randomNumberGenerator: () => number;
  terrainFeatures: TerrainFeatureRegistry;
  turn: number;
  units: Unit[];
  /** Asked whether a square may be started on (core-world-generator's `StartTileAllowed`): the shared one unless given. */
  ruleRegistry?: RuleRegistry;
};
/**
 * Where a destroyed civilization comes back, as v474.05 looks for it: with the loop that starts a civilization (civd
 * `NEWGAME.C` ~238, `init_civ`; civ1-world's `pickSite`, civ-clone/web-renderer#1647). A square of land with no hut,
 * worth at least 12 as a city site, at least 10 from the nearest city, on a continent with 32 squares a civilization
 * could start on (one fewer each 16 turns: `32 - turn_tick / 16 - trial / 64`), after AD 1 a continent no civilization has a city on (a Barbarian city doesn't count), and away from
 * the map's edges. Its 2,000 tries relax the site by 1 every 32, and the distance and the room by 1 every 64. `null`
 * means there is nowhere, as 2,000 failed tries do.
 *
 * Never a square a unit stands on, which v474.05 doesn't ask: it would put the Settlers in with them. Cities and units
 * that have been destroyed count for nothing, as the registries' `entries()` still hold them. As `pickSite` does, never
 * a square an add-on's `StartTileAllowed` rules rule out.
 */
export declare const respawnSite: ({
  ad,
  cities,
  goodyHuts,
  landMasses,
  randomNumberGenerator,
  terrainFeatures,
  turn,
  units,
  ruleRegistry,
}: RespawnSiteOptions) => Tile | null;
export default respawnSite;
