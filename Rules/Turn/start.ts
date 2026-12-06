import {
  Engine,
  instance as engineInstance,
} from '@civ-clone/core-engine/Engine';
import {
  GameDifficultyRegistry,
  instance as gameDifficultyRegistryInstance,
} from '@civ-clone/core-difficulty/GameDifficultyRegistry';
import {
  GameResultRegistry,
  instance as gameResultRegistryInstance,
} from '@civ-clone/core-turn-based-game/GameResultRegistry';
import { RETIREMENT_WARNING_YEARS, endYear } from '../../lib/scoring';
import { Year, instance as yearInstance } from '@civ-clone/core-game-year/Year';
import Criterion from '@civ-clone/core-rule/Criterion';
import Effect from '@civ-clone/core-rule/Effect';
import Start from '@civ-clone/core-turn-based-game/Rules/Start';
import Turn from '@civ-clone/core-turn-based-game/Turn';
import { levelOf } from '@civ-clone/civ1-difficulty/level';
import { yearCrossed } from '@civ-clone/base-game-end/lib/year';

export const getRules = (
  gameDifficultyRegistry: GameDifficultyRegistry = gameDifficultyRegistryInstance,
  gameResultRegistry: GameResultRegistry = gameResultRegistryInstance,
  year: Year = yearInstance,
  engine: Engine = engineInstance
): Start[] => [
  // The leader is warned once, on the first turn within 20 years of the end, as v474.05 (civd `TURN.C` ~239, when the
  //  year equals the warning year). It's the turn the year crosses the line, so a game loaded on a later turn doesn't
  //  warn again (one saved between turns and loaded on the crossing turn itself can).
  new Start(
    'civ1-game-end:turn/start/retirement-warning',
    new Criterion((): boolean => gameResultRegistry.get() === null),
    new Criterion((turn: Turn): boolean => {
      const warningYear =
        endYear(levelOf(gameDifficultyRegistry)) - RETIREMENT_WARNING_YEARS;

      return yearCrossed(year, turn.value(), warningYear);
    }),
    new Effect((): void => {
      engine.emit(
        'game:retirement-warning',
        endYear(levelOf(gameDifficultyRegistry))
      );
    })
  ),
];

export default getRules;
