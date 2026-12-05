import { describe, expect, it } from 'vitest'
import {
    ActionType,
    cubeVpTotal,
    isAwardShare,
    isEndGame,
    isFinishBuild,
    isPayDividends,
    isPlaceBid,
    isPlaceCube
} from '@tabletop/gulf-mobile-ohio'
import { scriptedStep, type TransitionStep } from '$lib/testing/transitionSteps.js'
import { useLargeBoard } from '$lib/testing/sessionHarness.js'
import {
    bidOf,
    cashChanges,
    charterFlipsOf,
    colourChosenOf,
    countSteps,
    cubeChanges,
    dividendsOf,
    droppedOf,
    endOf,
    placedCubeOf,
    rankSlides,
    saleMarkerOf,
    vpChanges,
    wonShareOf
} from './plan.js'

useLargeBoard()

function ofType(type: ActionType, also: (step: TransitionStep) => boolean = () => true) {
    return scriptedStep((step) => step.action.type === type && also(step))
}

// An auction its step leaves with one seat in, which the next step awards.
function decided(step: TransitionStep): boolean {
    return step.to.auction !== undefined && step.to.bidding().winner !== undefined
}

describe('the animation plan, read from the step’s states and the action’s record', () => {
    it('drops the placed cube into its hex and sends its VP to the player who placed it', () => {
        const step = ofType(ActionType.PlaceCube, (found) => {
            const vp = isPlaceCube(found.action) ? found.action.metadata?.vp : undefined
            return vp !== undefined && cubeVpTotal(vp) > 0
        })
        const placed = placedCubeOf(step.action)
        if (!isPlaceCube(step.action) || !step.action.metadata || !placed) {
            throw Error('No placed cube')
        }
        expect(cubeChanges(step.from, step.to)).toEqual({
            arriving: [{ hexId: step.action.hexId, railroadId: step.action.metadata.railroadId }],
            leaving: []
        })
        expect(placed.playerId).toBe(step.action.playerId)
        expect(placed.vp).toBe(cubeVpTotal(step.action.metadata.vp))
        expect(vpChanges(step.from, step.to)).toEqual([
            {
                playerId: placed.playerId,
                from: step.from.getPlayerState(placed.playerId).vp,
                to: step.from.getPlayerState(placed.playerId).vp + placed.vp
            }
        ])
        // An Undo takes the cube off again, the same cube.
        expect(cubeChanges(step.to, step.from).leaving).toEqual(
            cubeChanges(step.from, step.to).arriving
        )
    })

    it('names the railroads a placed cube made available, each unavailable before it', () => {
        const step = ofType(ActionType.PlaceCube, (found) =>
            isPlaceCube(found.action)
                ? (found.action.metadata?.madeAvailable.length ?? 0) > 0
                : false
        )
        const placed = placedCubeOf(step.action)
        expect(placed?.madeAvailable.length).toBeGreaterThan(0)
        for (const railroadId of placed?.madeAvailable ?? []) {
            expect(step.from.railroads[railroadId]?.status ?? 'unavailable').toBe('unavailable')
            expect(step.to.railroads[railroadId]?.status).toBe('available')
        }
    })

    it('drops one cube of the chosen colour onto the chartered railroad’s card', () => {
        const step = ofType(ActionType.ChooseColour)
        const chosen = colourChosenOf(step.from, step.to, step.action)
        expect(chosen?.railroadId).toBe(step.from.building?.railroadId)
        const railroad = chosen ? step.to.railroads[chosen.railroadId] : undefined
        expect(railroad?.status).toBe('chartered')
        expect(railroad?.status === 'chartered' ? railroad.colour : undefined).toBe(chosen?.colour)
        expect(colourChosenOf(step.from, step.to, undefined)).toBeUndefined()
    })

    it('ticks a bid up from the highest bid before it and moves the ring to the next bidder', () => {
        const step = ofType(ActionType.PlaceBid, (found) => !decided(found))
        const bid = bidOf(step.from, step.to, step.action)
        if (!isPlaceBid(step.action) || !bid || !step.from.auction) throw Error('No bid')
        const before = step.from.auction.bidding.participants.flatMap((seat) =>
            seat.bid === undefined ? [] : [seat.bid]
        )
        expect(bid.from).toBe(before.length > 0 ? Math.max(...before) : 0)
        expect(bid.amount).toBe(step.action.amount)
        expect(bid.amount).toBeGreaterThan(bid.from)
        expect(bid.nextBidderId).toBe(step.to.bidding().currentBidderId)
        expect(bid.nextBidderId).not.toBe(bid.playerId)
        expect(bid.out).toEqual(step.action.metadata?.withdrawnPlayerIds ?? [])
    })

    it('greys the seat that drops out, and the ring moves on only while the auction stays open', () => {
        const open = ofType(ActionType.DropOut, (found) => !decided(found))
        expect(droppedOf(open.to, open.action)).toEqual({
            playerId: open.action.playerId,
            nextBidderId: open.to.bidding().currentBidderId
        })
        const closing = ofType(ActionType.DropOut, decided)
        expect(droppedOf(closing.to, closing.action)?.nextBidderId).toBeUndefined()
    })

    it('slides a won share to its winner, who pays its price', () => {
        const step = ofType(ActionType.AwardShare, (found) =>
            isAwardShare(found.action) ? (found.action.metadata?.price ?? 0) > 0 : false
        )
        const won = wonShareOf(step.action)
        if (!won) throw Error('No share won')
        expect(won.playerId).toBe(step.action.playerId)
        const holders = step.to.shares[won.railroadId]
        expect(won.share === 'charter' ? holders?.charterHolderId : holders?.commonHolderId).toBe(
            won.playerId
        )
        expect(cashChanges(step.from, step.to)).toContainEqual({
            playerId: won.playerId,
            from: step.from.getPlayerState(won.playerId).cash,
            to: step.from.getPlayerState(won.playerId).cash - won.price
        })
    })

    it('flips a Charter from "$5" to "$3" when its Common share is put up', () => {
        const step = ofType(ActionType.AuctionCommon)
        const flips = charterFlipsOf(step.from, step.to)
        expect(flips).toHaveLength(1)
        const [railroadId] = flips
        if (!railroadId) throw Error('No Charter flipped')
        expect(step.from.shares[railroadId]?.charterFlipped).toBe(false)
        expect(step.to.shares[railroadId]?.charterFlipped).toBe(true)
        expect(charterFlipsOf(step.to, step.to)).toEqual([])
    })

    it('steps the sale marker on after a Common build, and back to Start when dividends are paid', () => {
        const finish = ofType(ActionType.FinishBuild, (found) =>
            isFinishBuild(found.action) ? found.action.metadata?.saleMarker !== undefined : false
        )
        const onward = saleMarkerOf(finish.from, finish.to)
        expect(onward).toEqual({
            from: finish.from.saleMarker,
            to: isFinishBuild(finish.action) ? finish.action.metadata?.saleMarker : -1
        })
        expect((onward?.to ?? 0) - (onward?.from ?? 0)).toBe(1)

        const paid = ofType(ActionType.PayDividends)
        expect(saleMarkerOf(paid.from, paid.to)).toEqual({ from: 2, to: 0 })
        const payouts = isPayDividends(paid.action) ? (paid.action.metadata?.payouts ?? {}) : {}
        const figures = dividendsOf(paid.from, paid.action)
        // Every seat paid something has a "+$n", in turn order, and none is "+$0".
        expect(figures.map((figure) => figure.playerId)).toEqual(
            paid.from.turnManager.turnOrder.filter((playerId) => (payouts[playerId] ?? 0) > 0)
        )
        for (const figure of figures) {
            expect(figure.amount).toBe(payouts[figure.playerId])
            expect(paid.to.getPlayerState(figure.playerId).cash).toBe(
                paid.from.getPlayerState(figure.playerId).cash + figure.amount
            )
        }
    })

    it('slides each rank from its place in turn order to its place by final VP at the end', () => {
        const step = ofType(ActionType.EndGame)
        const end = endOf(step.action)
        if (!end || !isEndGame(step.action) || !step.action.metadata) throw Error('No end')
        expect(end.turn).toBe(step.action.metadata.turn)
        expect(end.winnerIds).toEqual(step.action.metadata.winningPlayerIds)
        const vp = end.ranking.map((row) => row.vp)
        expect(vp).toEqual([...vp].sort((a, b) => b - a))
        const slides = rankSlides(end, step.action)
        const turnOrder = step.action.metadata.vp.map((entry) => entry.playerId)
        expect(slides.map((slide) => slide.toSlot)).toEqual(end.ranking.map((_, index) => index))
        for (const slide of slides) {
            expect(turnOrder[slide.fromSlot]).toBe(slide.playerId)
            expect(end.ranking[slide.toSlot]?.playerId).toBe(slide.playerId)
        }
        expect(endOf(undefined)).toBeUndefined()
    })

    it('counts a figure in at most twelve even ticks, ending on its value', () => {
        expect(countSteps(4, 4)).toEqual([])
        expect(countSteps(3, 6)).toEqual([
            { value: 4, at: 1 / 3 },
            { value: 5, at: 2 / 3 },
            { value: 6, at: 1 }
        ])
        const long = countSteps(0, 30)
        expect(long).toHaveLength(12)
        expect(long[long.length - 1]).toEqual({ value: 30, at: 1 })
        expect(countSteps(12, 9).map((tick) => tick.value)).toEqual([11, 10, 9])
    })
})
