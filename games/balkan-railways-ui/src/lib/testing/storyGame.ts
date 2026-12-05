import {
    ActionSpace,
    ActionType,
    BALKAN_MAP,
    MachineState,
    routeContinuations,
    type Railway
} from '@tabletop/balkan-railways'
import {
    HEX,
    act,
    edited,
    hydrated,
    pathBetween,
    pathToNearestCity,
    startTable,
    withTrack,
    type PlayedTable
} from './sessionHarness.js'

// Answers the pay-off step, when it is offered, as asked.
function answerPayOff(table: PlayedTable, payOff = false): PlayedTable {
    if (table.state.machineState !== MachineState.PayingOff) {
        return table
    }
    return act(table, { type: payOff ? ActionType.PayOffLoan : ActionType.KeepLoans })
}

// The seat on the clock picks the Orient Express route, railway by railway, from Trieste.
function pickRoute(table: PlayedTable): PlayedTable {
    const map = BALKAN_MAP
    const picked: Railway[] = []
    for (;;) {
        const [next] = routeContinuations(map, table.state.track, picked)
        if (!next) {
            break
        }
        picked.push(next)
    }
    const route = picked.map((railway) => ({
        playerId: railway.playerId,
        hexId: railway.hexIds[0]
    }))
    return act(table, { type: ActionType.ChooseOrientExpressRoute, route })
}

// A five-seat game played through the engine that holds every kind of history line: Dana's Expand
// first joins Trieste to an Approach and she claims the Orient Express; Rhys buys the Rijeka card
// and pays off a loan; Ann starts into Rijeka and keeps her loans; Tovah fills Rijeka without Rhys,
// so his card goes void; Imre, insolvent, buys nothing and is out; in round 2 Dana, her supply
// gone, chooses Merge and builds nothing, and the game ends. Positions between turns are set by
// hand where moves would take long to reach them.
export function storyTable(): PlayedTable {
    const rhysRailway = pathToNearestCity(HEX.approach)
    const city = rhysRailway[rhysRailway.length - 1]
    let table = edited(
        withTrack(startTable(5), {
            rhys: rhysRailway,
            dana: pathBetween(HEX.trieste, city).slice(0, -1)
        }),
        (state) => {
            state.getPlayerState('dana').lastAction = ActionSpace.Start
        }
    )

    // Dana: Expand into the city, claim the route.
    table = act(table, { type: ActionType.ChooseAction, space: ActionSpace.Expand })
    table = act(table, { type: ActionType.BuildTrack, hexes: [city] })
    table = pickRoute(table)
    table = answerPayOff(table)

    // Rhys: buy the Rijeka card, then pay off a loan.
    table = edited(table, (state) => {
        const rhys = state.getPlayerState('rhys')
        rhys.cash = 20
        rhys.loans = 1
    })
    table = act(table, { type: ActionType.ChooseAction, space: ActionSpace.Purchase })
    table = act(table, { type: ActionType.PurchaseInterest, cardId: 'card.rijeka' })
    table = answerPayOff(table, true)

    // Ann: start in Rijeka and Selce, then keep her loans.
    table = edited(table, (state) => {
        const ann = state.getPlayerState('ann')
        ann.cash = 30
        ann.loans = 1
    })
    table = act(table, { type: ActionType.ChooseAction, space: ActionSpace.Start })
    table = act(table, { type: ActionType.BuildTrack, hexes: [HEX.rijeka, HEX.selce] })
    table = answerPayOff(table)

    // Tovah: start in Trieste and Rijeka, which fills it without Rhys.
    table = act(table, { type: ActionType.ChooseAction, space: ActionSpace.Start })
    table = act(table, { type: ActionType.BuildTrack, hexes: [HEX.trieste, HEX.rijeka] })
    table = answerPayOff(table)

    // Imre: at the most loans with no income, he buys nothing and is out.
    table = edited(table, (state) => {
        const imre = state.getPlayerState('imre')
        imre.loans = 16
        imre.income = 0
    })
    table = act(table, { type: ActionType.ChooseAction, space: ActionSpace.Purchase })
    table = act(table, { type: ActionType.BuyNothing })
    table = answerPayOff(table)

    // Round 2, Dana: her supply gone, she merges nothing and the game ends.
    const supply = hydrated(table).supplyOf('dana')
    const spare = BALKAN_MAP.hexes
        .map((hex) => hex.id)
        .filter(
            (hexId) =>
                BALKAN_MAP.kind(hexId) === 'plain' &&
                !table.state.track.some((cube) => cube.hexId === hexId)
        )
        .slice(0, supply)
    table = withTrack(table, { dana: spare })
    table = act(table, { type: ActionType.ChooseAction, space: ActionSpace.Merge })
    table = act(table, { type: ActionType.BuildNothing })
    return answerPayOff(table)
}
