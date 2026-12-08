"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.getRules = exports.civilWarPriority = void 0;
const RuleIds_1 = require("../../RuleIds");
const civilWar_1 = require("../../lib/civilWar");
const civilWar_2 = require("@civ-clone/base-civil-war/lib/civilWar");
const Captured_1 = require("@civ-clone/core-city/Rules/Captured");
const CivilWar_1 = require("@civ-clone/base-civil-war/Rules/CivilWar");
const Criterion_1 = require("@civ-clone/core-rule/Criterion");
const Effect_1 = require("@civ-clone/core-rule/Effect");
const Gold_1 = require("@civ-clone/base-city-yield-gold/Gold");
const CityImprovements_1 = require("@civ-clone/library-city/CityImprovements");
const Never_1 = require("@civ-clone/core-diplomacy/Expiries/Never");
const Priority_1 = require("@civ-clone/core-rule/Priority");
const RebelCities_1 = require("@civ-clone/base-civil-war/Rules/RebelCities");
const Research_1 = require("@civ-clone/core-science/Yields/Research");
const Seceded_1 = require("@civ-clone/base-civil-war/Rules/Seceded");
const Vendetta_1 = require("@civ-clone/library-diplomacy/Declarations/Vendetta");
const isBarbarian_1 = require("@civ-clone/base-civilization-barbarian/isBarbarian");
const isHuman_1 = require("@civ-clone/civ1-difficulty/isHuman");
const revolt_1 = require("@civ-clone/civ1-unit/lib/revolt");
const makeContact_1 = require("@civ-clone/base-diplomacy-interaction-contact/makeContact");
/**
 * Where the civil war runs among a capture's rules: first, as `capunit` decides it before anything else of the
 *  capture, so before the plunder (which then reads the loser's halved gold) and before the Palace is lost.
 */
exports.civilWarPriority = 900;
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
const getRules = (game) => {
    const rebuild = (loser) => {
        // Only a computer player's, as in v474.05, where no one else's empire splits: a person chooses their own builds,
        //  whatever rule set has their empire split.
        if ((0, isHuman_1.default)(loser, game.clients)) {
            return;
        }
        const central = (0, civilWar_1.centralCity)(game.cities.getByPlayer(loser));
        if (central === null) {
            return;
        }
        try {
            game.cityBuilds.getByCity(central).build(CityImprovements_1.Palace);
        }
        catch (e) {
            // Nothing to build it with: the rebuilding is left to the computer player's own choices.
        }
    };
    return [
        // `old != civnow`: a person's empire never splits. Nor the barbarians', who have no capital.
        new CivilWar_1.default(RuleIds_1.CIVIL_WAR_COMPUTER_RULE, new Effect_1.default((city, captor, loser) => !(0, isBarbarian_1.default)(loser) && !(0, isHuman_1.default)(loser, game.clients))),
        new CivilWar_1.default(RuleIds_1.CIVIL_WAR_CAPITAL_RULE, new Effect_1.default((city) => (0, civilWar_1.hasPalace)(game, city))),
        new CivilWar_1.default(RuleIds_1.CIVIL_WAR_CITIES_RULE, 
        // The city taken is still the loser's in v474.05 (`city_count[old]`).
        new Effect_1.default((city, captor, loser) => game.cities.getByPlayer(loser).length + 1 > 4)),
        new CivilWar_1.default(RuleIds_1.CIVIL_WAR_OUTRANKS_PERSON_RULE, new Effect_1.default((city, captor, loser) => (0, civilWar_1.outranksThePerson)(game, city, captor, loser))),
        new RebelCities_1.default(RuleIds_1.REBEL_CITIES_RULE, new Effect_1.default((loser, lost) => (0, civilWar_1.rebelCitiesOf)(game, loser, lost))),
        new Captured_1.default(RuleIds_1.CIVIL_WAR_RULE, new Priority_1.default(exports.civilWarPriority), new Criterion_1.default((city, captor, loser, cause) => !(0, revolt_1.isRevolt)(cause) && (0, civilWar_2.breaksOut)(city, captor, loser, game.rules)), new Effect_1.default((city, captor, loser) => {
            if ((0, civilWar_2.default)(game, loser, city, {
                // The rebels know what the loser knows, and nothing else to start with.
                heldOff: ['civ1-science:player/added/starting-advances'],
            }) === null) {
                rebuild(loser);
            }
        })),
        // `money[new_civ] = money[old] / 2; money[old] -= money[new_civ];`
        new Seceded_1.default(RuleIds_1.SECEDED_GOLD_RULE, new Effect_1.default((rebels, loser) => {
            var _a, _b;
            const half = Math.floor((0, civilWar_1.goldOf)(game, loser) / 2), treasury = (player) => game.playerTreasuries
                .getByPlayer(player)
                .find((treasury) => treasury.yield() === Gold_1.default);
            (_a = treasury(loser)) === null || _a === void 0 ? void 0 : _a.subtract(half);
            (_b = treasury(rebels)) === null || _b === void 0 ? void 0 : _b.add(half);
        })),
        // `civ_gov[new_civ] = civ_gov[old];`
        new Seceded_1.default(RuleIds_1.SECEDED_GOVERNMENT_RULE, new Effect_1.default((rebels, loser) => {
            const current = game.playerGovernments.getByPlayer(loser).current();
            if (current === null) {
                return;
            }
            game.playerGovernments
                .getByPlayer(rebels)
                .set(new current.constructor());
        })),
        // `civ_research_tally[new_civ] = civ_research_tally[old];`: the research so far, toward what the loser is
        //  researching, if anything (base-civil-war gives the advances).
        new Seceded_1.default(RuleIds_1.SECEDED_RESEARCH_RULE, new Effect_1.default((rebels, loser) => {
            const from = game.playerResearch.getByPlayer(loser), to = game.playerResearch.getByPlayer(rebels), researching = from.researching();
            if (researching !== null) {
                try {
                    to.research(researching);
                }
                catch (e) {
                    // Not one the rebels can research: they choose their own.
                }
            }
            // Kept with nothing being researched too: an advance just gained leaves what was over, and no target.
            to.add(new Research_1.default(from.progress().value()));
        })),
        // `transfer_city`'s `map_refresh(n, x, y)`: the rebels see their cities and the squares those work, which a city
        //  must know to work them. Nothing else of what the loser has explored.
        new Seceded_1.default(RuleIds_1.SECEDED_MAP_RULE, new Effect_1.default((rebels, loser, cities) => {
            const playerWorld = game.playerWorlds.getByPlayer(rebels);
            cities.forEach((city) => playerWorld.register(city.tile(), ...city.tiles().entries()));
        })),
        // `treaty_low(old, new_civ) |= 1; treaty_low(new_civ, old) |= 9;`: in contact, with no treaty, so at war. Nothing
        //  is set between the rebels and anyone else, whoever took the capital included: they are strangers until their
        //  units meet.
        new Seceded_1.default(RuleIds_1.SECEDED_CONTACT_RULE, new Effect_1.default((rebels, loser) => {
            (0, makeContact_1.default)(game.interactions, rebels, loser, game.rules, game.turn);
            // The `8` of that `|= 9`: the rebels hold a Vendetta against the empire they left, and it holds none against
            //  them. After the government rule above, as a change of government drops the grudges a player holds.
            game.interactions.register(new Vendetta_1.default(rebels, loser, new Never_1.default(), game.rules));
        })),
        // `central_city`, for each side: the captured capital is no longer the loser's. v474.05 gives the loser's only to
        //  a computer player, the only kind that splits there; here to whichever empire a rule set lets split.
        new Seceded_1.default(RuleIds_1.SECEDED_PALACES_RULE, new Effect_1.default((rebels, loser) => [rebels, loser].forEach((player) => {
            const central = (0, civilWar_1.centralCity)(game.cities.getByPlayer(player));
            if (central !== null && !(0, civilWar_1.hasPalace)(game, central)) {
                new CityImprovements_1.Palace(central, game.rules);
            }
        }))),
    ];
};
exports.getRules = getRules;
exports.default = exports.getRules;
//# sourceMappingURL=civilWar.js.map