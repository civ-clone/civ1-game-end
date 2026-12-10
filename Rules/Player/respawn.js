"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.getRules = exports.lastRespawnTurn = void 0;
const respawn_1 = require("@civ-clone/base-game-end/lib/respawn");
const Criterion_1 = require("@civ-clone/core-rule/Criterion");
const Defeated_1 = require("@civ-clone/core-player/Rules/Defeated");
const Effect_1 = require("@civ-clone/core-rule/Effect");
const Low_1 = require("@civ-clone/core-rule/Priorities/Low");
const byLevel_1 = require("@civ-clone/base-game-end/lib/byLevel");
const isHuman_1 = require("@civ-clone/civ1-difficulty/isHuman");
const level_1 = require("@civ-clone/civ1-difficulty/level");
const respawnSite_1 = require("../../lib/respawnSite");
// The last turn, in v474.05's count (0 at 4000 BC), on which a destroyed civilization comes back: 350 on Chieftain,
//  50 fewer for each level up, to 150 on Emperor (`StartGameMenu.cs` L589; Rome on 640K a Day pp250-251).
exports.lastRespawnTurn = (0, byLevel_1.default)(350, -50);
const getRules = (game) => [
    // A computer civilization destroyed early comes back, as a new civilization with a Settlers somewhere empty, so the
    //  world can't be conquered for good before `lastRespawnTurn` (civ-clone/web-renderer#178). `Low`, after the player
    //  has left the game. v474.05 brings each slot back once, as the other civilization of its colour; colours aren't
    //  modelled here, so a civilization comes back while there are civilizations left to come back as.
    new Defeated_1.default('civ1-game-end:player/defeated/respawn', new Low_1.default(), new Criterion_1.default((player) => !(0, isHuman_1.default)(player, game.clients)), 
    // A `Respawns` rule may decide instead (`base-game-end`); Civilization registers none.
    new Criterion_1.default((player) => (0, respawn_1.respawns)(player, game.rules, () => game.turn.value() - 1 <= (0, exports.lastRespawnTurn)((0, level_1.levelOf)(game.difficulty)))), new Criterion_1.default(() => game.civilizations.length > 0), new Effect_1.default((defeated) => {
        (0, respawn_1.default)(game, defeated, {
            site: () => (0, respawnSite_1.default)({
                ad: game.year.value() > 0,
                cities: game.cities.entries(),
                goodyHuts: game.goodyHuts,
                landMasses: game.landMasses.entries(),
                randomNumberGenerator: game.rng,
                terrainFeatures: game.terrainFeatures,
                turn: game.turn.value() - 1,
                units: game.units.entries(),
                ruleRegistry: game.rules,
            }),
            // It starts with no advances of its own: v474.05 clears them, then gives it only those below. civ1-science's
            //  random starting advances are for the start of the game, so they're held off while it's added.
            heldOff: ['civ1-science:player/added/starting-advances'],
            // Half the advances it may inherit (`base-game-end`'s `inheritedAdvances`): what the human knows that another
            //  civilization also knows, or, with no human seat, what any two civilizations know
            //  (civ-clone/web-renderer#609).
            isHuman: (other) => (0, isHuman_1.default)(other, game.clients),
            inherits: () => game.rng() < 0.5,
        });
    })),
];
exports.getRules = getRules;
exports.default = exports.getRules;
//# sourceMappingURL=respawn.js.map