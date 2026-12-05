import { ActionSource, createAction } from '@tabletop/common'
import { describe, expect, it } from 'vitest'
import type { CityId, RailroadId } from '../data/ids.js'
import { ActionType } from '../definition/actions.js'
import { MachineState } from '../definition/states.js'
import { auctionableCommonIds } from '../rules/actionsOffered.js'
import { FIXTURE_BOARD, fixtureHexId as hex } from '../testing/fixtureMap.js'
import {
    afterAll,
    chartered,
    lastRun,
    metadataOf,
    runAction,
    runActions,
    stateAt,
    typesOf,
    validActions,
    type StateRecipe
} from '../testing/fixtures.js'
import { AuctionCommon, HydratedAuctionCommon } from './auctionCommon.js'
import { useFixtureBoard } from '../testing/specBoard.js'

useFixtureBoard()

const city = (cityId: CityId) => FIXTURE_BOARD.cityHexId(cityId)

const auctionCommon = (playerId: string, railroadId: RailroadId = 'south-sc') => ({
    type: ActionType.AuctionCommon,
    playerId,
    railroadId
})
const auctionCommonAction = (playerId: string, railroadId: RailroadId) =>
    new HydratedAuctionCommon(
        createAction(AuctionCommon, { playerId, railroadId, source: ActionSource.User })
    )
const bid = (playerId: string, amount: number) => ({
    type: ActionType.PlaceBid,
    playerId,
    amount
})
const dropOut = (playerId: string) => ({ type: ActionType.DropOut, playerId })

// Dana holds South Carolina's Charter: green, from Charleston to Wilmington, its Common unsold.
const SC_CHARTERED: StateRecipe = {
    railroads: { 'south-sc': chartered('green') },
    shares: { 'south-sc': { charterHolderId: 'dana', charterFlipped: false } },
    track: {
        [city('south-charleston')]: ['south-sc'],
        [city('south-wilmington')]: ['south-sc']
    }
}

describe('Auction a Common Share (rules-interpretations: Which Common shares can be auctioned)', () => {
    it('is offered for a chartered railroad whose Common share is unsold, to any player on their turn', () => {
        const state = stateAt({ ...SC_CHARTERED, turnPlayerId: 'rhys' })
        expect(auctionableCommonIds(state)).toEqual(['south-sc'])
        expect(validActions(state, 'rhys')).toEqual([
            ActionType.CharterRailroad,
            ActionType.AuctionCommon,
            ActionType.Pass
        ])
    })

    it('is not offered for a railroad not chartered, or a Common share already sold', () => {
        expect(auctionableCommonIds(stateAt())).toEqual([])
        const sold = stateAt({
            ...SC_CHARTERED,
            shares: {
                'south-sc': { charterHolderId: 'dana', commonHolderId: 'ann', charterFlipped: true }
            }
        })
        expect(auctionableCommonIds(sold)).toEqual([])
        expect(auctionCommonAction('dana', 'south-sc').verdict(sold)).toEqual({
            legal: false,
            reason: 'not-auctionable'
        })
        expect(auctionCommonAction('dana', 'south-cen').verdict(stateAt())).toEqual({
            legal: false,
            reason: 'not-auctionable'
        })
    })

    it('turns the Charter to its $3 side at once and puts the Common share up, the turn player to open', () => {
        const run = runAction(
            stateAt({ ...SC_CHARTERED, turnPlayerId: 'rhys' }),
            auctionCommon('rhys')
        )
        expect(metadataOf(run.processed[0])).toEqual({ turn: 1 })
        const state = afterAll([run])
        expect(state.shares['south-sc']).toEqual({ charterHolderId: 'dana', charterFlipped: true })
        expect(state.machineState).toBe(MachineState.Bidding)
        expect(state.auction).toMatchObject({ railroadId: 'south-sc', share: 'common' })
        expect(state.activePlayerIds).toEqual(['rhys'])
    })

    it('still gives the share for $0 with no build, the Charter turned (rules-interpretations: Common share build)', () => {
        const runs = runActions(stateAt({ ...SC_CHARTERED, turnPlayerId: 'rhys' }), [
            auctionCommon('rhys'),
            bid('rhys', 0),
            dropOut('ann'),
            dropOut('tovah'),
            dropOut('dana')
        ])
        expect(typesOf(lastRun(runs))).toEqual([ActionType.DropOut, ActionType.AwardShare])
        const won = afterAll(runs)
        expect(won.machineState).toBe(MachineState.Building)
        expect(validActions(won, 'rhys')).toEqual([ActionType.FinishBuild])
        const state = afterAll([runAction(won, { type: ActionType.FinishBuild, playerId: 'rhys' })])
        expect(state.shares['south-sc']).toEqual({
            charterHolderId: 'dana',
            commonHolderId: 'rhys',
            charterFlipped: true
        })
        expect(state.getPlayerState('rhys').cash).toBe(30)
        expect(state.track).toEqual(SC_CHARTERED.track)
        expect(state.machineState).toBe(MachineState.ChoosingAction)
        expect(state.activePlayerIds).toEqual(['ann'])
    })

    it('lets the winner, the President included, build in the railroad’s colour with the bid', () => {
        const won = afterAll(
            runActions(stateAt(SC_CHARTERED), [
                auctionCommon('dana'),
                bid('dana', 7),
                dropOut('rhys'),
                dropOut('ann'),
                dropOut('tovah')
            ])
        )
        expect(won.machineState).toBe(MachineState.Building)
        expect(won.building).toEqual({
            kind: 'common',
            playerId: 'dana',
            railroadId: 'south-sc',
            treasury: 7,
            cubesPlaced: 0
        })
        expect(validActions(won, 'dana')).toEqual([ActionType.PlaceCube, ActionType.FinishBuild])
        const runs = runActions(won, [
            { type: ActionType.PlaceCube, playerId: 'dana', hexId: hex(7, 3) },
            { type: ActionType.FinishBuild, playerId: 'dana' }
        ])
        expect(metadataOf(lastRun(runs).processed[0])).toMatchObject({
            kind: 'common',
            returned: 4
        })
        const state = afterAll(runs)
        expect(state.track[hex(7, 3)]).toEqual(['south-sc'])
        expect(state.getPlayerState('dana').cash).toBe(23)
        expect(state.shares['south-sc']).toEqual({
            charterHolderId: 'dana',
            commonHolderId: 'dana',
            charterFlipped: true
        })
    })
})
