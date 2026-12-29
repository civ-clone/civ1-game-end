import { GameResultRegistry } from '@civ-clone/core-turn-based-game/GameResultRegistry';
import Player from '@civ-clone/core-player/Player';
import { PlayerWorldRegistry } from '@civ-clone/core-player-world/PlayerWorldRegistry';
import { RuleRegistry } from '@civ-clone/core-rule/RuleRegistry';
/**
 * The conquest bonus `player` scores, or `null` unless they conquered the world. The opponents are every other player
 * the game started with: each has a `PlayerWorld` from the start, kept when they are destroyed. The barbarians have one
 * too and are no opponent (civ-clone/web-renderer#169), nor is anyone `ruleRegistry`, the game's own rules, leaves out
 * (`CountsForConquest`). v474.05 counts turns from
 * 0 at 4000 BC where ours start at 1, so its turn is one less.
 */
export declare const conquestBonusFor: (
  player: Player,
  gameResultRegistry: GameResultRegistry,
  playerWorldRegistry: PlayerWorldRegistry,
  ruleRegistry?: RuleRegistry
) => number | null;
export default conquestBonusFor;
