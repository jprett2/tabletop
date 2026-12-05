import { afterEach, describe, expect, it, vi } from 'vitest'
import { flushSync } from 'svelte'
import { GameSession } from '@tabletop/frontend-components'
import {
    ActionType,
    BuildTrack,
    DISTRICT_VP,
    MachineState,
    claimCount,
    claimName,
    coloradoBoard,
    isCloseMines,
    isScoreMines,
    legalPlacements,
    type DistrictId,
    type HexId
} from '@tabletop/colorado-midland'
import { createGame, engine, grownTrack } from '@tabletop/colorado-midland/testing'
import {
    act,
    disposeSessions,
    edited,
    hydrated,
    onTheClock,
    openSessionHoldingSaves,
    openSessionOn,
    seatId,
    setUpTable,
    startTable,
    type PlayedTable
} from '$lib/testing/sessionHarness.js'
import type { ColoradoMidlandGameSession } from './session.svelte.js'

afterEach(() => {
    disposeSessions()
    vi.restoreAllMocks()
})

const board = coloradoBoard()

function spyOnApply() {
    return vi.spyOn(GameSession.prototype, 'applyAction').mockResolvedValue()
}

async function settled(session: ColoradoMidlandGameSession) {
    flushSync()
    await session.waitForVisibleTransitionSettled()
    flushSync()
}

// Dana, the First Player, has chosen to build in the first round.
function buildingTable(): PlayedTable {
    return act(setUpTable(), { type: ActionType.Build })
}

describe('setup', () => {
    it('lets the First Player choose any of the six colour groups for the first railroad', async () => {
        const session = await openSessionOn(startTable())
        expect(session.myPlayerId).toBe(seatId('Dana'))
        expect(session.choosingFirstRailroad).toBe(true)
        expect(session.firstRailroadChoices).toEqual([
            'railroad.purple',
            'railroad.blue',
            'railroad.yellow',
            'railroad.green',
            'railroad.red',
            'railroad.brown'
        ])
        expect(session.claimChoices).toEqual([])
        expect(session.progressLine).toBe('Setup')
    })

    it('offers the placing player each district they hold, with its count and value, highest value first', async () => {
        const table = act(startTable(), {
            type: ActionType.ChooseFirstRailroad,
            railroadId: 'railroad.blue'
        })
        const session = await openSessionOn(table)
        const holdings = hydrated(table).getPlayerState(seatId('Dana')).holdings
        expect(session.placingClaim).toBe(true)
        expect(session.fillingPosition).toBe(0)
        expect(session.claimChoices.length).toBeGreaterThan(0)
        for (const choice of session.claimChoices) {
            expect(choice.count).toBe(claimCount(holdings, choice.districtId))
            expect(choice.value).toBe(DISTRICT_VP[choice.districtId])
        }
        const values = session.claimChoices.map((choice) => choice.value)
        expect(values).toEqual(values.toSorted((a, b) => b - a))
        expect(session.claimChoices.reduce((total, choice) => total + choice.count, 0)).toBe(
            session.totalHoldings(seatId('Dana'))
        )
    })

    it('takes a hotseat game through setup to the first action, each claim to the next position under its card’s name', async () => {
        const session = await openSessionOn(startTable())
        await session.chooseFirstRailroad('railroad.blue')
        await settled(session)
        expect(session.gameState.track).toEqual({ [board.cityHexId('denver')]: ['railroad.blue'] })
        const placed: DistrictId[] = []
        while (session.placingClaim) {
            const position = session.fillingPosition
            const [choice] = session.claimChoices
            await session.placeClaim(choice.districtId)
            await settled(session)
            expect(session.gameState.mineTrack[position ?? -1]?.districtId).toBe(choice.districtId)
            placed.push(choice.districtId)
        }
        expect(placed).toHaveLength(12)
        expect(session.gameState.machineState).toBe(MachineState.ChoosingAction)
        expect(session.choosingAction).toBe(true)
        expect(session.myPlayerId).toBe(seatId('Dana'))
        const first = session.mineRows[0]
        expect(first.claimName).toBe(claimName(placed[0], 1))
        expect(session.progressLine).toMatch(/^Round 1 · /)
    })

    it('names each claim button by the card it places: the name offered is the name the placed mine takes', async () => {
        const session = await openSessionOn(
            act(startTable(), { type: ActionType.ChooseFirstRailroad, railroadId: 'railroad.blue' })
        )
        const offered = new Map<DistrictId, string[]>()
        while (session.placingClaim) {
            const position = session.fillingPosition ?? -1
            const [choice] = session.claimChoices
            offered.set(choice.districtId, [
                ...(offered.get(choice.districtId) ?? []),
                choice.claimName
            ])
            await session.placeClaim(choice.districtId)
            await settled(session)
            expect(session.mineRows[position].claimName).toBe(choice.claimName)
        }
        // A district placed twice offers its next card the second time.
        const repeated = [...offered.values()].find((names) => names.length > 1)
        expect(repeated).toBeDefined()
        expect(new Set(repeated).size).toBe(repeated?.length)
    })
})

describe('the action choice', () => {
    it('offers the First Player all three actions, with an own mine on the track and a group and city free', async () => {
        const session = await openSessionOn(setUpTable())
        expect(session.actionChoices).toEqual({ build: true, start: true, shutDown: true })
    })

    it('offers Start a railroad to the First Player only, and Shut down only with an own mine on the track', async () => {
        let table = act(setUpTable(), {
            type: ActionType.StartRailroad,
            groupId: 'railroad.red',
            cityId: 'pueblo'
        })
        expect(onTheClock(table)).toBe(seatId('Rhys'))
        table = edited(table, (state) => {
            state.mineTrack = state.mineTrack.map((mine) =>
                mine?.playerId === seatId('Rhys') ? null : mine
            )
        })
        const session = await openSessionOn(table)
        expect(session.actionChoices).toEqual({ build: true, start: false, shutDown: false })
    })
})

describe('building', () => {
    it('rings each hex a cube may go to with its cost and the railroads that may place it', async () => {
        const table = buildingTable()
        const session = await openSessionOn(table)
        const placements = legalPlacements(board, hydrated(table), 5)
        expect(placements.length).toBeGreaterThan(0)
        const hexes = new Set<HexId>(placements.map((placement) => placement.hexId))
        expect(session.buildRings.map((ring) => ring.hexId).toSorted()).toEqual(
            [...hexes].toSorted()
        )
        for (const ring of session.buildRings) {
            expect(ring.cost).toBe(board.cost(ring.hexId))
            expect(ring.railroadIds).toEqual(
                placements
                    .filter((placement) => placement.hexId === ring.hexId)
                    .map((placement) => placement.railroadId)
            )
        }
    })

    it('rings nothing while a save is in flight', async () => {
        const { session, release } = await openSessionHoldingSaves(buildingTable())
        const [ring] = session.buildRings
        expect(ring).toBeDefined()
        void session.applyAction(
            session.createPlayerAction(BuildTrack, {
                railroadId: ring.railroadIds[0],
                hexId: ring.hexId
            })
        )
        flushSync()
        expect(session.busy).toBe(true)
        expect(session.canAct).toBe(false)
        expect(session.buildRings).toEqual([])
        release()
    })
})

describe('the three actions', () => {
    it('opens a Build with Build track, its five points to spend', async () => {
        const session = await openSessionOn(setUpTable())
        await session.chooseBuild()
        await settled(session)
        expect(session.building).toBe(true)
        expect(session.pointsLeft).toBe(5)
        expect(session.buildRings.length).toBeGreaterThan(0)
        expect(session.undoShown).toBe(true)
    })

    it('starts a railroad from an unused colour group, then a ringed city with room, Undo stepping back a press at a time', async () => {
        const session = await openSessionOn(setUpTable())
        expect(session.undoShown).toBe(false)
        session.chooseStart()
        flushSync()
        expect(session.stagedAction).toBe('start')
        expect(session.startGroups).toEqual([
            'railroad.purple',
            'railroad.yellow',
            'railroad.green',
            'railroad.red',
            'railroad.brown'
        ])
        expect(session.boardPicks).toEqual([])
        session.chooseStartGroup('railroad.red')
        flushSync()
        const cities = ['denver', 'colorado-springs', 'pueblo', 'trinidad'] as const
        expect(session.boardPicks).toEqual(
            cities.map((cityId) => ({ hexId: board.cityHexId(cityId), cost: undefined }))
        )
        await session.undo()
        flushSync()
        expect(session.stagedGroup).toBeUndefined()
        expect(session.stagedAction).toBe('start')
        session.chooseStartGroup('railroad.red')
        flushSync()
        await session.chooseHex(board.cityHexId('pueblo'))
        await settled(session)
        expect(session.gameState.track[board.cityHexId('pueblo')]).toEqual(['railroad.red'])
        expect(session.gameState.railroads.map((railroad) => railroad.id)).toContain('railroad.red')
        expect(session.myPlayerId).toBe(seatId('Rhys'))
    })

    it('shuts down one of the player’s own mines, then places the replacement chosen from their Holdings', async () => {
        const table = setUpTable()
        const session = await openSessionOn(table)
        session.chooseShutDown()
        flushSync()
        const own = hydrated(table)
            .mineTrack.map((mine, position) => ({ mine, position }))
            .filter(({ mine }) => mine?.playerId === seatId('Dana'))
        expect(session.ownMines.map((mine) => mine.position)).toEqual(
            own.map(({ position }) => position)
        )
        const [first] = session.ownMines
        expect(first.claimName).toBe(
            own[0].mine ? claimName(own[0].mine.districtId, own[0].mine.claimNumber) : ''
        )
        await session.chooseMineToShut(first.mineId)
        flushSync()
        expect(session.stagedMine).toEqual(first)
        expect(session.replacementChoices).toMatchObject(session.holdingsOf(seatId('Dana')))
        const [replacement] = session.replacementChoices
        await session.chooseReplacement(replacement.districtId)
        await settled(session)
        expect(session.gameState.mineTrack.some((mine) => mine?.mineId === first.mineId)).toBe(
            false
        )
        expect(session.gameState.discards).toEqual({ [first.districtId]: 1 })
    })

    it('names each replacement button by the card it places: the name offered is the name the replacement takes', async () => {
        const session = await openSessionOn(setUpTable())
        session.chooseShutDown()
        flushSync()
        const [first] = session.ownMines
        await session.chooseMineToShut(first.mineId)
        flushSync()
        // The shut mine's own district, if held, is offered its next card, the mine still placed.
        const replacement =
            session.replacementChoices.find((choice) => choice.districtId === first.districtId) ??
            session.replacementChoices[0]
        await session.chooseReplacement(replacement.districtId)
        await settled(session)
        const placed = session.mineRows.findLast((row) => row.mine !== undefined)
        expect(placed?.mine?.districtId).toBe(replacement.districtId)
        expect(placed?.claimName).toBe(replacement.claimName)
    })

    it('shuts a mine down at once when the player’s Holdings are empty', async () => {
        const table = edited(setUpTable(), (state) => {
            state.getPlayerState(seatId('Dana')).holdings = {}
        })
        const session = await openSessionOn(table)
        session.chooseShutDown()
        flushSync()
        const [first] = session.ownMines
        await session.chooseMineToShut(first.mineId)
        await settled(session)
        expect(session.gameState.mineTrack.some((mine) => mine?.mineId === first.mineId)).toBe(
            false
        )
        expect(session.myPlayerId).toBe(seatId('Rhys'))
    })
})

describe('a railroad’s last cube', () => {
    // Blue has one cube left, and Dana is building.
    function lastCubeTable(): PlayedTable {
        const table = setUpTable()
        const grown = grownTrack(board, hydrated(table), 'railroad.blue', 30)
        return act(
            edited(table, (state) => {
                state.track = grown
            }),
            { type: ActionType.Build }
        )
    }

    it('offers the unused colour groups to take over, or none, as soon as the last cube is placed', async () => {
        const session = await openSessionOn(lastCubeTable())
        const [ring] = session.buildRings
        await session.buildTrack(ring.hexId)
        await settled(session)
        expect(session.takeover).toEqual({
            railroadId: 'railroad.blue',
            groupIds: [
                'railroad.purple',
                'railroad.yellow',
                'railroad.green',
                'railroad.red',
                'railroad.brown'
            ]
        })
        expect(session.buildRings).toEqual([])
        await session.takeOver('railroad.green')
        await settled(session)
        expect(session.takeover).toBeUndefined()
        expect(session.gameState.railroads[0].groups).toEqual(['railroad.blue', 'railroad.green'])
    })

    it('asks the builder to finish when nothing fits the points left, after a decline', async () => {
        const session = await openSessionOn(lastCubeTable())
        const [ring] = session.buildRings
        await session.buildTrack(ring.hexId)
        await settled(session)
        await session.declineTakeover()
        await settled(session)
        expect(session.nothingFits).toBe(true)
        expect(session.buildRings).toEqual([])
        expect(session.undoShown).toBe(true)
        await session.finishBuild()
        await settled(session)
        expect(session.myPlayerId).toBe(seatId('Rhys'))
        expect(session.choosingAction).toBe(true)
    })

    it('never asks to finish while a placement fits: the Build ends by itself at 0 points', async () => {
        const session = await openSessionOn(buildingTable())
        expect(session.nothingFits).toBe(false)
        while (session.building) {
            const cheapest = Math.min(...session.buildRings.map((ring) => ring.cost))
            const ring = session.buildRings.find((candidate) => candidate.cost === cheapest)
            if (!ring) break
            expect(session.nothingFits).toBe(false)
            await session.buildTrack(ring.hexId)
            await settled(session)
        }
        expect(session.myPlayerId).toBe(seatId('Rhys'))
    })
})

describe('the Big Bonus note', () => {
    it('names the district a cube just entered and the players it paid', async () => {
        const table = setUpTable()
        const [top] = hydrated(table).mineTrack
        if (!top) throw new Error('The Mine Track is full')
        const districtHex = board.districtHexId(top.districtId)
        const [beside] = board.adjacentHexIds(districtHex)
        const session = await openSessionOn(
            act(
                edited(table, (state) => {
                    state.track = { ...state.track, [beside]: ['railroad.blue'] }
                }),
                { type: ActionType.Build }
            )
        )
        expect(session.bigBonus).toBeUndefined()
        await session.buildTrack(districtHex)
        await settled(session)
        const payees = hydrated(table)
            .mineTrack.flatMap((mine) =>
                mine?.districtId === top.districtId ? [mine.playerId] : []
            )
            .filter((playerId, index, all) => all.indexOf(playerId) === index)
        expect(session.bigBonus).toEqual({
            districtName: expect.any(String),
            playerIds: payees
        })
    })
})

describe('choosing a ringed hex', () => {
    // Red also stands in Denver beside Blue, so the hexes round Denver may take either.
    function twoRailroadsTable(): PlayedTable {
        const denver = board.cityHexId('denver')
        return act(
            edited(setUpTable(), (state) => {
                state.railroads = [
                    ...state.railroads,
                    { id: 'railroad.red', groups: ['railroad.red'] }
                ]
                state.track = { ...state.track, [denver]: ['railroad.blue', 'railroad.red'] }
            }),
            { type: ActionType.Build }
        )
    }

    it('places the cube at once where only one railroad may go', async () => {
        const session = await openSessionOn(buildingTable())
        const [ring] = session.buildRings
        expect(ring.railroadIds).toEqual(['railroad.blue'])
        await session.buildTrack(ring.hexId)
        await settled(session)
        expect(session.gameState.track[ring.hexId]).toEqual(['railroad.blue'])
        expect(session.pointsLeft).toBe(5 - ring.cost)
        expect(session.popupRing).toBeUndefined()
    })

    it('opens the railroad popup on a hex several railroads may enter, sending nothing yet', async () => {
        const session = await openSessionOn(twoRailroadsTable())
        const ring = session.buildRings.find((candidate) => candidate.railroadIds.length > 1)
        expect(ring?.railroadIds).toEqual(['railroad.blue', 'railroad.red'])
        if (!ring) return
        const apply = spyOnApply()
        await session.buildTrack(ring.hexId)
        expect(apply).not.toHaveBeenCalled()
        expect(session.popupRing).toEqual(ring)
        expect(session.undoShown).toBe(true)
    })

    it('closes the popup on Undo, undoing no action', async () => {
        const session = await openSessionOn(twoRailroadsTable())
        const ring = session.buildRings.find((candidate) => candidate.railroadIds.length > 1)
        if (!ring) throw new Error('No hex for two railroads')
        await session.buildTrack(ring.hexId)
        const before = session.gameState.actionCount
        await session.undo()
        await settled(session)
        expect(session.popupRing).toBeUndefined()
        expect(session.gameState.actionCount).toBe(before)
        expect(session.gameState.machineState).toBe(MachineState.Building)
    })

    it('places the cube of the railroad chosen in the popup', async () => {
        const session = await openSessionOn(twoRailroadsTable())
        const ring = session.buildRings.find((candidate) => candidate.railroadIds.length > 1)
        if (!ring) throw new Error('No hex for two railroads')
        await session.buildTrack(ring.hexId)
        await session.chooseRailroad('railroad.red')
        await settled(session)
        expect(session.gameState.track[ring.hexId]).toEqual(['railroad.red'])
        expect(session.popupRing).toBeUndefined()
    })
})

describe('the Mine Track', () => {
    it('shows each mine’s card name, the railroads at its district and what it would score now', async () => {
        const table = edited(setUpTable(), (state) => {
            const mine = state.mineTrack[0]
            if (mine) {
                state.track = {
                    ...state.track,
                    [board.districtHexId(mine.districtId)]: ['railroad.blue', 'railroad.red']
                }
            }
        })
        const session = await openSessionOn(table)
        const [first, second] = session.mineRows
        const mine = first.mine
        expect(mine).toBeDefined()
        if (!mine) return
        expect(first.claimName).toBe(claimName(mine.districtId, mine.claimNumber))
        expect(first.railroadIds).toEqual(['railroad.blue', 'railroad.red'])
        expect(first.value).toBe(DISTRICT_VP[mine.districtId])
        expect(first.scoresNow).toBe(2 * DISTRICT_VP[mine.districtId])
        if (second.mine && second.mine.districtId !== mine.districtId) {
            expect(second.railroadIds).toEqual([])
            expect(second.scoresNow).toBe(0)
        }
    })

    it('lists every position, the empty ones without a mine', async () => {
        const table = act(startTable(3), {
            type: ActionType.ChooseFirstRailroad,
            railroadId: 'railroad.blue'
        })
        const session = await openSessionOn(table)
        expect(session.mineRows).toHaveLength(9)
        expect(session.mineRows.every((row) => row.mine === undefined)).toBe(true)
    })
})

describe('the round’s end', () => {
    function validActionTypesOf(table: PlayedTable, playerId: string): string[] {
        return engine.getValidActionTypesForPlayer(
            createGame(table.state.players.length),
            table.state,
            playerId
        )
    }

    // Each seat builds its five points at the cheapest hexes, declining any takeover and
    // finishing when nothing fits, until the round's mines are scored and closed.
    function roundEndTable(): PlayedTable {
        let table = setUpTable()
        while (table.state.machineState !== MachineState.ReplacingMines) {
            const state = hydrated(table)
            const valid = validActionTypesOf(table, onTheClock(table))
            if (valid.includes(ActionType.Build)) {
                table = act(table, { type: ActionType.Build })
            } else if (valid.includes(ActionType.DeclineTakeover)) {
                table = act(table, { type: ActionType.DeclineTakeover })
            } else if (valid.includes(ActionType.FinishBuild)) {
                table = act(table, { type: ActionType.FinishBuild })
            } else {
                const placements = legalPlacements(board, state, state.building?.pointsLeft ?? 0)
                const cheapest = Math.min(...placements.map((placement) => placement.cost))
                const placement = placements.find((candidate) => candidate.cost === cheapest)
                if (!placement) throw new Error('A Build with nothing to place')
                table = act(table, {
                    type: ActionType.BuildTrack,
                    railroadId: placement.railroadId,
                    hexId: placement.hexId
                })
            }
        }
        return table
    }

    it('shows the Replacement Order with the box being filled ringed, and the closed mines with what they scored', async () => {
        const table = roundEndTable()
        const session = await openSessionOn(table)
        const closing = table.actions.findLast((action) => action.type === ActionType.CloseMines)
        const scoring = table.actions.findLast((action) => action.type === ActionType.ScoreMines)
        if (!isCloseMines(closing) || !closing.metadata) throw new Error('No mines closed')
        if (!isScoreMines(scoring) || !scoring.metadata) throw new Error('No mines scored')
        const scores = scoring.metadata.scores
        expect(session.replacementBoxes).toEqual(
            closing.metadata.replacementOrder.map((box, index) => ({
                playerId: box.playerId,
                position: box.position,
                done: false,
                current: index === 0
            }))
        )
        expect(session.closedThisRound).toEqual(
            closing.metadata.closed.map((mine) => ({
                position: mine.position,
                playerId: mine.playerId,
                districtId: mine.districtId,
                claimName: claimName(mine.districtId, mine.claimNumber),
                scored: scores.find((score) => score.position === mine.position)?.vp ?? 0
            }))
        )
        const stayed = session.mineRows.filter((row) => row.mine !== undefined)
        expect(stayed.length).toBe(12 - 4)
        for (const row of stayed) {
            expect(row.scoredThisRound).toBe(
                scores.find(
                    (score) =>
                        score.districtId === row.mine?.districtId &&
                        score.claimNumber === row.mine?.claimNumber
                )?.vp
            )
        }
        expect(session.fillingPosition).toBe(closing.metadata.replacementOrder[0].position)
    })

    it('offers only the refilling player’s own districts, as counted in their Holdings', async () => {
        const table = roundEndTable()
        const session = await openSessionOn(table)
        const refiller = onTheClock(table)
        expect(session.myPlayerId).toBe(refiller)
        expect(session.placingClaim).toBe(true)
        expect(session.claimChoices).toMatchObject(session.holdingsOf(refiller))
        const holdings = hydrated(table).getPlayerState(refiller).holdings
        for (const choice of session.claimChoices) {
            expect(choice.count).toBe(claimCount(holdings, choice.districtId))
        }
    })

    it('ticks a box once its refill is placed and rings the next', async () => {
        const session = await openSessionOn(roundEndTable())
        const [choice] = session.claimChoices
        await session.placeClaim(choice.districtId)
        await settled(session)
        expect(session.gameState.machineState).toBe(MachineState.ReplacingMines)
        expect(session.replacementBoxes[0]).toMatchObject({ done: true, current: false })
        expect(session.replacementBoxes[1]).toMatchObject({ done: false, current: true })
    })

    it('names each refill button by the card it places: the name offered is the name the refill takes', async () => {
        const session = await openSessionOn(roundEndTable())
        const position = session.fillingPosition ?? -1
        const [choice] = session.claimChoices
        await session.placeClaim(choice.districtId)
        await settled(session)
        expect(session.mineRows[position].mine?.districtId).toBe(choice.districtId)
        expect(session.mineRows[position].claimName).toBe(choice.claimName)
    })

    it('shows no round-end view during a round', async () => {
        const session = await openSessionOn(setUpTable())
        expect(session.replacementBoxes).toEqual([])
        expect(session.closedThisRound).toEqual([])
        expect(session.mineRows.every((row) => row.scoredThisRound === undefined)).toBe(true)
    })
})

describe('a save in flight', () => {
    it('sends nothing more until the save lands', async () => {
        const table = act(startTable(), {
            type: ActionType.ChooseFirstRailroad,
            railroadId: 'railroad.blue'
        })
        const { session, release } = await openSessionHoldingSaves(table)
        const [first, second] = session.claimChoices
        void session.placeClaim(first.districtId)
        flushSync()
        expect(session.busy).toBe(true)
        expect(session.canAct).toBe(false)
        const apply = spyOnApply()
        await session.placeClaim((second ?? first).districtId)
        expect(apply).not.toHaveBeenCalled()
        apply.mockRestore()
        release()
    })
})
