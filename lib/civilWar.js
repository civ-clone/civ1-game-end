"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.rebelCitiesOf = exports.centralCity = exports.outranksThePerson = exports.outranks = exports.captureRankings = exports.hasPalace = exports.goldOf = void 0;
const Gold_1 = require("@civ-clone/base-city-yield-gold/Gold");
const CityImprovements_1 = require("@civ-clone/library-city/CityImprovements");
const civ1Distance_1 = require("@civ-clone/civ1-world/lib/civ1Distance");
const isBarbarian_1 = require("@civ-clone/base-civilization-barbarian/isBarbarian");
const isHuman_1 = require("@civ-clone/civ1-difficulty/isHuman");
const rank_1 = require("@civ-clone/core-power/lib/rank");
// Civilization's civil war (civd `CAPTURE.C` `capunit` ~40 and `CIVWAR.C`, v474.05; civ-clone/web-renderer#125), on
//  `base-civil-war`. v474.05 numbers its civilizations 1 to 7 and splits one only into a number with no cities and no
//  units; here there are no numbers, so the rebels can be added while a civilization is left for them to be.
/** How much gold `player` has. */
const goldOf = (game, player) => {
    var _a, _b;
    return (_b = (_a = game.playerTreasuries
        .getByPlayer(player)
        .find((treasury) => treasury.yield() === Gold_1.default)) === null || _a === void 0 ? void 0 : _a.value()) !== null && _b !== void 0 ? _b : 0;
};
exports.goldOf = goldOf;
/** Whether `city` has its Palace standing. */
const hasPalace = (game, city) => game.cityImprovements
    .getByCity(city)
    .some((improvement) => improvement instanceof CityImprovements_1.Palace);
exports.hasPalace = hasPalace;
/**
 * The civilizations from the strongest down, as `rate_civs` ranks them (`TURN.C` ~388, civ1-power's `Rank` rules),
 *  with `city` counted as `loser`'s rather than `captor`'s. v474.05 rates everyone as the turn begins, so when a
 *  capital falls the ratings still have it with the civilization that lost it; here the rank is read as it stands,
 *  so the capital's citizens (`citizens[i] << 3`) are put back. The barbarians aren't rated.
 */
const captureRankings = (game, city, captor, loser) => {
    const citizens = game.cityGrowth.getByCity(city).size() << 3, players = game.players
        .entries()
        .filter((player) => !(0, isBarbarian_1.default)(player));
    // A loser the capture has already defeated is no longer among the players.
    if (!players.includes(loser) && !(0, isBarbarian_1.default)(loser)) {
        players.push(loser);
    }
    return players
        .map((player, index) => ({
        player,
        index,
        score: (0, rank_1.rank)(player, game.rules) +
            (player === loser ? citizens : 0) -
            (player === captor ? citizens : 0),
    }))
        .sort((a, b) => b.score - a.score || a.index - b.index)
        .map(({ player }) => player);
};
exports.captureRankings = captureRankings;
/** Whether `loser` ranks above `other` as `city` falls (`nation_ratings[other] < nation_ratings[loser]`). */
const outranks = (game, city, captor, loser, other) => {
    const rankings = (0, exports.captureRankings)(game, city, captor, loser);
    return (rankings.includes(other) &&
        rankings.indexOf(loser) < rankings.indexOf(other));
};
exports.outranks = outranks;
/**
 * Whether `loser` outranks the person playing (`nation_ratings[civnow] < nation_ratings[old]`), whoever took the city.
 *  v474.05 has one person; with more than one playing, the weakest of them, and with none, no empire splits.
 */
const outranksThePerson = (game, city, captor, loser) => {
    const rankings = (0, exports.captureRankings)(game, city, captor, loser), people = rankings.filter((player) => (0, isHuman_1.default)(player, game.clients));
    return (people.length > 0 &&
        rankings.indexOf(loser) < rankings.indexOf(people[people.length - 1]));
};
exports.outranksThePerson = outranksThePerson;
/**
 * `central_city` (`CIVWAR.C` ~200): the city with the least total distance to all of `cities`, the first on a tie;
 *  `null` with none.
 */
const centralCity = (cities) => {
    let best = null, bestTotal = 0x7fff;
    cities.forEach((city) => {
        const total = cities.reduce((sum, other) => sum + (0, civ1Distance_1.default)(city.tile(), other.tile()), 0);
        if (total < bestTotal) {
            bestTotal = total;
            best = city;
        }
    });
    return best;
};
exports.centralCity = centralCity;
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
const rebelCitiesOf = (game, loser, lost) => {
    var _a;
    const sizeOf = (city) => game.cityGrowth.getByCity(city).size(), cities = game.cities
        .entries()
        .filter((city) => !city.destroyed() && (city === lost || city.player() === loser)), landMassOf = (city) => game.landMasses.getByTile(city.tile()), sizes = new Map(), capital = landMassOf(lost);
    cities.forEach((city) => {
        var _a;
        const landMass = landMassOf(city);
        sizes.set(landMass, ((_a = sizes.get(landMass)) !== null && _a !== void 0 ? _a : 0) + sizeOf(city));
    });
    const order = [
        ...game.landMasses.entries(),
        ...(sizes.has(null) ? [null] : []),
    ].filter((landMass) => { var _a; return ((_a = sizes.get(landMass)) !== null && _a !== void 0 ? _a : 0) !== 0; }), rebelLandMasses = new Set();
    let loyal = (_a = sizes.get(capital)) !== null && _a !== void 0 ? _a : 0, rebel = 0;
    order.forEach((landMass) => {
        const size = sizes.get(landMass);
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
    const others = cities.filter((city) => city !== lost), leavingOne = (picked) => {
        if (picked.length < others.length) {
            return picked;
        }
        const nearest = others.reduce((nearest, city) => nearest === null ||
            (0, civ1Distance_1.default)(lost.tile(), city.tile()) <
                (0, civ1Distance_1.default)(lost.tile(), nearest.tile())
            ? city
            : nearest, null);
        return picked.filter((city) => city !== nearest);
    };
    if (rebel * 2 > loyal && rebel <= loyal) {
        return leavingOne(others.filter((city) => rebelLandMasses.has(landMassOf(city))));
    }
    const total = cities.reduce((sum, city) => sum + sizeOf(city), 0), remaining = [...others], chosen = [];
    rebel = 0;
    while (rebel * 3 < total) {
        let farthest = null, maximum = 1;
        remaining.forEach((city) => {
            const distance = (0, civ1Distance_1.default)(lost.tile(), city.tile());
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
exports.rebelCitiesOf = rebelCitiesOf;
//# sourceMappingURL=civilWar.js.map