import { GameResultRegistry } from '@civ-clone/core-turn-based-game/GameResultRegistry';
import Player from '@civ-clone/core-player/Player';
import { PlayerWorldRegistry } from '@civ-clone/core-player-world/PlayerWorldRegistry';
import {
  RuleRegistry,
  instance as ruleRegistryInstance,
} from '@civ-clone/core-rule/RuleRegistry';
import { conquestBonusFor as baseConquestBonusFor } from '@civ-clone/base-game-end/lib/conquest';
import { conquestBonus } from './scoring';

/**
 * The conquest bonus `player` scores, or `null` unless they conquered the world. The opponents are every other player
 * the game started with: each has a `PlayerWorld` from the start, kept when they are destroyed. The barbarians have one
 * too and are no opponent (civ-clone/web-renderer#169), nor is anyone `ruleRegistry`, the game's own rules, leaves out
 * (`CountsForConquest`). v474.05 counts turns from
 * 0 at 4000 BC where ours start at 1, so its turn is one less.
 */
export const conquestBonusFor = (
  player: Player,
  gameResultRegistry: GameResultRegistry,
  playerWorldRegistry: PlayerWorldRegistry,
  ruleRegistry: RuleRegistry = ruleRegistryInstance
): number | null =>
  baseConquestBonusFor(
    player,
    gameResultRegistry,
    playerWorldRegistry,
    (turn: number, opponents: number): number =>
      conquestBonus(turn - 1, opponents),
    ruleRegistry
  );

export default conquestBonusFor;
