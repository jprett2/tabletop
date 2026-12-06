import { describe, expect, it } from 'vitest'
import {
    ActionSpace,
    ActionType,
    MachineState,
    isChooseOrientExpressRoute
} from '@tabletop/balkan-railways'
import {
    HEX,
    act,
    edited,
    hydrated,
    seatId,
    startTable,
    type PlayedTable
} from '$lib/testing/sessionHarness.js'
import { storyTable } from '$lib/testing/storyGame.js'
import { stepOf, stepsBetween } from '$lib/testing/transitionSteps.js'
import { PANEL } from '$lib/utils/marginPanel.js'
import {
    buildLimitStep,
    cardChanges,
    countSteps,
    cubeChanges,
    incomeChanges,
    loanChanges,
    locomotiveChanges,
    playersOut,
    routeOf
} from './plan.js'

const dana = seatId('Dana')
const rhys = seatId('Rhys')

function choose(table: PlayedTable, space: ActionSpace): PlayedTable {
    return act(table, { type: ActionType.ChooseAction, space })
}

// Dana starts in Trieste and Ljubljana: two cubes, two loans for the $7, income up by $5.
function firstBuild(): { before: PlayedTable; after: PlayedTable } {
    const before = choose(startTable(), ActionSpace.Start)
    return {
        before,
        after: kept(
            act(before, { type: ActionType.BuildTrack, hexes: [HEX.trieste, HEX.ljubljana] })
        )
    }
}

// Answers the pay-off step, when it is offered, by keeping the loans.
function kept(table: PlayedTable): PlayedTable {
    return table.state.machineState === MachineState.PayingOff
        ? act(table, { type: ActionType.KeepLoans })
        : table
}

describe('the motion plan, from the step’s states and the action’s record', () => {
    it('drops the built cubes in the order they were placed, and takes them off on an Undo', () => {
        const { before, after } = firstBuild()
        const step = stepOf(before, after, ActionType.BuildTrack)
        expect(cubeChanges(step.from, step.to)).toEqual({
            arriving: [
                { hexId: HEX.trieste, playerId: dana },
                { hexId: HEX.ljubljana, playerId: dana }
            ],
            leaving: []
        })
        expect(cubeChanges(step.to, step.from)).toEqual({
            arriving: [],
            leaving: [
                { hexId: HEX.trieste, playerId: dana },
                { hexId: HEX.ljubljana, playerId: dana }
            ]
        })
    })

    it('slides the chooser’s locomotive to its new action box and re-centres the box it left', () => {
        const before = startTable()
        const step = stepOf(before, choose(before, ActionSpace.Start), ActionType.ChooseAction)
        const { slides, leaving } = locomotiveChanges(step.from, step.to)
        expect(leaving).toEqual([])
        const danaSlide = slides.find((slide) => slide.playerId === dana)
        // Start is the box left of Expand, where every locomotive begins.
        expect(danaSlide?.by.x).toBeLessThan(0)
        // The three locomotives left in Expand close up behind her, Rhys first in the row.
        expect(slides.map((slide) => slide.playerId)).toEqual([
            dana,
            rhys,
            seatId('Ann'),
            seatId('Tovah')
        ])
        expect(slides.find((slide) => slide.playerId === rhys)?.by).toEqual({
            x: -(PANEL.locomotive.width + PANEL.locomotive.gap),
            y: 0
        })
    })

    it('steps the build limit marker up at the end of a turn that built, and counts the income up', () => {
        const { before, after } = firstBuild()
        const steps = stepsBetween(before, after)
        const build = steps.find((step) => step.action.type === ActionType.BuildTrack)
        const endTurn = steps.find((step) => step.action.type === ActionType.EndTurn)
        expect(build && incomeChanges(build.from, build.to)).toEqual([
            { playerId: dana, from: 0, to: 5 }
        ])
        expect(build && loanChanges(build.from, build.to)).toEqual([
            { playerId: dana, from: 0, to: 2 }
        ])
        expect(endTurn && buildLimitStep(endTurn.from, endTurn.to)).toEqual({ from: 3, to: 4 })
        expect(build && buildLimitStep(build.from, build.to)).toBeUndefined()
    })

    it('flips a bought card to its owner, and greys a card turned face down', () => {
        const buying = choose(startTable(), ActionSpace.Purchase)
        const bought = act(buying, { type: ActionType.PurchaseInterest, cardId: 'card.ljubljana' })
        const purchase = stepOf(buying, bought, ActionType.PurchaseInterest)
        expect(cardChanges(purchase.from, purchase.to)).toEqual({
            bought: ['card.ljubljana'],
            turned: []
        })
        const turned = edited(bought, (state) => {
            state.turnCardsFaceDown(['card.ljubljana'])
        })
        expect(cardChanges(hydrated(bought), hydrated(turned))).toEqual({
            bought: [],
            turned: ['card.ljubljana']
        })
    })

    it('lights the Orient Express route railway by railway, its gains adding up to each owner’s rise in income', () => {
        const story = storyTable()
        const route = story.actions.find(isChooseOrientExpressRoute)
        const claim = hydrated(story).orientExpress
        expect(claim).toBeDefined()
        const plan = routeOf({ orientExpress: claim }, route)
        expect(plan?.railways).toEqual(claim?.route)
        const gains = route?.metadata?.gains ?? []
        expect(gains.length).toBeGreaterThan(0)
        for (const gain of gains) {
            const shared = (plan?.gains ?? [])
                .filter((share) => share.playerId === gain.playerId)
                .reduce((sum, share) => sum + share.amount, 0)
            expect(shared).toBe(gain.incomeGained)
        }
        expect(plan?.gains.every((share) => share.amount > 0 && share.amount <= 5)).toBe(true)
        expect(routeOf({ orientExpress: claim }, undefined)).toBeUndefined()
    })

    it('greys a player who goes out and takes their locomotive off the track', () => {
        const insolvent = edited(choose(startTable(), ActionSpace.Purchase), (state) => {
            const player = state.getPlayerState(dana)
            player.loans = 16
            player.income = 0
        })
        const after = kept(act(insolvent, { type: ActionType.BuyNothing }))
        const endTurn = stepOf(insolvent, after, ActionType.EndTurn)
        expect(playersOut(endTurn.from, endTurn.to)).toEqual([dana])
        expect(locomotiveChanges(endTurn.from, endTurn.to).leaving).toEqual([dana])
    })

    it('counts a figure one step a unit, at most twelve steps, ending on the new value', () => {
        expect(countSteps(0, 3)).toEqual([
            { value: 1, at: 1 / 3 },
            { value: 2, at: 2 / 3 },
            { value: 3, at: 1 }
        ])
        const long = countSteps(4, 40)
        expect(long).toHaveLength(12)
        expect(long.at(-1)).toEqual({ value: 40, at: 1 })
        expect(countSteps(5, 5)).toEqual([])
    })
})
