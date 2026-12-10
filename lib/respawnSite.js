"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.respawnSite = void 0;
const isBarbarian_1 = require("@civ-clone/base-civilization-barbarian/isBarbarian");
const pick_start_tile_1 = require("@civ-clone/civ1-world/Rules/Player/pick-start-tile");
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
const respawnSite = ({ ad, cities, goodyHuts, landMasses, randomNumberGenerator, terrainFeatures, turn, units, ruleRegistry, }) => {
    var _a;
    const [anywhere] = landMasses.flatMap((landMass) => landMass.tiles().slice(0, 1));
    if (anywhere === undefined) {
        return null;
    }
    const standing = cities.filter((city) => !city.destroyed()), cityTiles = standing.map((city) => city.tile()), 
    // v474.05 counts the seven civilizations' cities on a continent, not the Barbarians' (civd `NEWGAME.C` 196,
    //  civ-clone/web-renderer#1756): a continent holding only theirs is still nobody's.
    civilizationCityTiles = standing
        .filter((city) => !(0, isBarbarian_1.default)(city.player()))
        .map((city) => city.tile()), occupied = new Set(units
        .filter((unit) => !unit.destroyed())
        .map((unit) => unit.tile())), settled = new Set(landMasses.filter((landMass) => landMass
        .tiles()
        .some((tile) => civilizationCityTiles.includes(tile))));
    return ((_a = (0, pick_start_tile_1.pickSite)({
        width: anywhere.map().width(),
        height: anywhere.map().height(),
        landMasses,
        away: cityTiles,
        goodyHutRegistry: goodyHuts,
        terrainFeatureRegistry: terrainFeatures,
        randomNumberGenerator,
        room: 32 - Math.floor(turn / 16),
        excludes: (tile, landMass) => occupied.has(tile) || (ad && settled.has(landMass)),
        ruleRegistry,
    })) !== null && _a !== void 0 ? _a : null);
};
exports.respawnSite = respawnSite;
exports.default = exports.respawnSite;
//# sourceMappingURL=respawnSite.js.map