import { DefaultStateLogger, type GameRuntime } from '@tabletop/common'
import {
    GulfMobileOhioGameStateValidator,
    type GulfMobileOhioGameState,
    type HydratedGulfMobileOhioGameState
} from '../model/gameState.js'
import { GulfMobileOhioApiActions } from './apiActions.js'
import { GulfMobileOhioColors } from './colors.js'
import { GulfMobileOhioGameExploration } from './exploration.js'
import { GulfMobileOhioHydrator } from './hydrator.js'
import { GulfMobileOhioGameInitializer } from './initializer.js'
import { GulfMobileOhioProgression } from './progression.js'
import { GulfMobileOhioScoring } from './scoring.js'
import { GulfMobileOhioStateHandlers } from './stateHandlers.js'

// Nothing a player sees is hidden: cash, shares and victory points are public. The one protected
// draw, a map's extra starting railroad, happens at setup and is shown at once, so the runtime
// registers no `visibility`.
export const GulfMobileOhioRuntime = {
    randomnessVersion: 1,
    exploration: new GulfMobileOhioGameExploration(),
    initializer: new GulfMobileOhioGameInitializer(),
    canonicalStateValidator: GulfMobileOhioGameStateValidator,
    hydrator: new GulfMobileOhioHydrator(),
    stateHandlers: GulfMobileOhioStateHandlers,
    apiActions: GulfMobileOhioApiActions,
    playerColors: GulfMobileOhioColors,
    // Victory points, the only value the end of game ranks by; ties share the win.
    scoring: new GulfMobileOhioScoring(),
    progression: new GulfMobileOhioProgression(),
    stateLogger: new DefaultStateLogger()
} satisfies GameRuntime<GulfMobileOhioGameState, HydratedGulfMobileOhioGameState>
