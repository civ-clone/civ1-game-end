"use strict";
/**
 * The ids of the civil war's rules (civ-clone/web-renderer#125), for a rule set that changes when an empire splits.
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.CIVIL_WAR_WHOSE_RULES = exports.SECEDED_PALACES_RULE = exports.SECEDED_CONTACT_RULE = exports.SECEDED_MAP_RULE = exports.SECEDED_RESEARCH_RULE = exports.SECEDED_GOVERNMENT_RULE = exports.SECEDED_GOLD_RULE = exports.REBEL_CITIES_RULE = exports.CIVIL_WAR_OUTRANKS_PERSON_RULE = exports.CIVIL_WAR_COMPUTER_RULE = exports.CIVIL_WAR_CITIES_RULE = exports.CIVIL_WAR_CAPITAL_RULE = exports.CIVIL_WAR_RULE = void 0;
/** The `Captured` rule that starts the civil war, or failing a civilization for the rebels, a new Palace. */
exports.CIVIL_WAR_RULE = 'civ1-game-end:city/captured/civil-war';
/** The city taken held the Palace. */
exports.CIVIL_WAR_CAPITAL_RULE = 'civ1-game-end:civil-war/capital';
/** The empire had more than 4 cities, the one taken among them. */
exports.CIVIL_WAR_CITIES_RULE = 'civ1-game-end:civil-war/cities';
/** The empire is a computer player's: a person's never splits. */
exports.CIVIL_WAR_COMPUTER_RULE = 'civ1-game-end:civil-war/computer-player';
/** The empire outranks the person playing, whoever took its capital. */
exports.CIVIL_WAR_OUTRANKS_PERSON_RULE = 'civ1-game-end:civil-war/outranks-the-person';
/** Which cities join the rebels. */
exports.REBEL_CITIES_RULE = 'civ1-game-end:civil-war/rebel-cities';
/** What the rebels take with them, and what each side is left with. */
exports.SECEDED_GOLD_RULE = 'civ1-game-end:civil-war/seceded/gold';
exports.SECEDED_GOVERNMENT_RULE = 'civ1-game-end:civil-war/seceded/government';
exports.SECEDED_RESEARCH_RULE = 'civ1-game-end:civil-war/seceded/research';
exports.SECEDED_MAP_RULE = 'civ1-game-end:civil-war/seceded/map';
exports.SECEDED_CONTACT_RULE = 'civ1-game-end:civil-war/seceded/contact';
exports.SECEDED_PALACES_RULE = 'civ1-game-end:civil-war/seceded/palaces';
/** The two conditions a rule set may put its own in place of: whose empire splits, and whom it must outrank. */
exports.CIVIL_WAR_WHOSE_RULES = [
    exports.CIVIL_WAR_COMPUTER_RULE,
    exports.CIVIL_WAR_OUTRANKS_PERSON_RULE,
];
//# sourceMappingURL=RuleIds.js.map