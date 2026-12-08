/**
 * The ids of the civil war's rules (civ-clone/web-renderer#125), for a rule set that changes when an empire splits.
 */
/** The `Captured` rule that starts the civil war, or failing a civilization for the rebels, a new Palace. */
export declare const CIVIL_WAR_RULE = 'civ1-game-end:city/captured/civil-war';
/** The city taken held the Palace. */
export declare const CIVIL_WAR_CAPITAL_RULE = 'civ1-game-end:civil-war/capital';
/** The empire had more than 4 cities, the one taken among them. */
export declare const CIVIL_WAR_CITIES_RULE = 'civ1-game-end:civil-war/cities';
/** The empire is a computer player's: a person's never splits. */
export declare const CIVIL_WAR_COMPUTER_RULE =
  'civ1-game-end:civil-war/computer-player';
/** The empire outranks the person playing, whoever took its capital. */
export declare const CIVIL_WAR_OUTRANKS_PERSON_RULE =
  'civ1-game-end:civil-war/outranks-the-person';
/** Which cities join the rebels. */
export declare const REBEL_CITIES_RULE = 'civ1-game-end:civil-war/rebel-cities';
/** What the rebels take with them, and what each side is left with. */
export declare const SECEDED_GOLD_RULE = 'civ1-game-end:civil-war/seceded/gold';
export declare const SECEDED_GOVERNMENT_RULE =
  'civ1-game-end:civil-war/seceded/government';
export declare const SECEDED_RESEARCH_RULE =
  'civ1-game-end:civil-war/seceded/research';
export declare const SECEDED_MAP_RULE = 'civ1-game-end:civil-war/seceded/map';
export declare const SECEDED_CONTACT_RULE =
  'civ1-game-end:civil-war/seceded/contact';
export declare const SECEDED_PALACES_RULE =
  'civ1-game-end:civil-war/seceded/palaces';
/** The two conditions a rule set may put its own in place of: whose empire splits, and whom it must outrank. */
export declare const CIVIL_WAR_WHOSE_RULES: string[];
