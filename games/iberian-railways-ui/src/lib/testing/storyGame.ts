import { ActionSpace, ActionType, IBERIAN_MAP, MachineState } from '@tabletop/iberian-railways'
import {
    HEX,
    act,
    edited,
    hydrated,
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

// A five-seat game played through the engine that holds every kind of history line: Dana starts
// in Madrid and Toledo; Rhys buys the Valencia card and pays off a loan; Ann starts in Porto,
// whose card she holds, so it pays, and keeps her loans; Tovah fills Valencia without Rhys, so his
// card is lost; Imre, insolvent, buys nothing and is out; in turn 2 Dana, her supply gone, chooses
// Merge and builds nothing, and the game ends. Positions between turns are set by hand where
// moves would take long to reach them.
export function storyTable(): PlayedTable {
    let table = edited(withTrack(startTable(5), { imre: [HEX.valencia] }), (state) => {
        state.cards['card.porto'] = { playerId: 'ann', faceUp: true }
    })

    // Dana: start in Madrid and Toledo.
    table = act(table, { type: ActionType.ChooseAction, space: ActionSpace.Start })
    table = act(table, { type: ActionType.BuildTrack, hexes: [HEX.madridSouth, HEX.toledo] })
    table = answerPayOff(table)

    // Rhys: buy the Valencia card, then pay off a loan.
    table = edited(table, (state) => {
        const rhys = state.getPlayerState('rhys')
        rhys.cash = 20
        rhys.loans = 1
    })
    table = act(table, { type: ActionType.ChooseAction, space: ActionSpace.Purchase })
    table = act(table, { type: ActionType.PurchaseInterest, cardId: 'card.valencia' })
    table = answerPayOff(table, true)

    // Ann: start in Porto and Coimbra, then keep her loans.
    table = edited(table, (state) => {
        const ann = state.getPlayerState('ann')
        ann.cash = 30
        ann.loans = 1
    })
    table = act(table, { type: ActionType.ChooseAction, space: ActionSpace.Start })
    table = act(table, { type: ActionType.BuildTrack, hexes: [HEX.porto, HEX.coimbra] })
    table = answerPayOff(table)

    // Tovah: start in Valencia and Castellón, which fills Valencia without Rhys.
    table = act(table, { type: ActionType.ChooseAction, space: ActionSpace.Start })
    table = act(table, { type: ActionType.BuildTrack, hexes: [HEX.valencia, HEX.castellon] })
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

    // Turn 2, Dana: her supply gone, she merges nothing and the game ends.
    const supply = hydrated(table).supplyOf('dana')
    const spare = IBERIAN_MAP.hexes
        .map((hex) => hex.id)
        .filter(
            (hexId) =>
                IBERIAN_MAP.kind(hexId) === 'plain' &&
                !table.state.track.some((cube) => cube.hexId === hexId)
        )
        .slice(0, supply)
    table = withTrack(table, { dana: spare })
    table = act(table, { type: ActionType.ChooseAction, space: ActionSpace.Merge })
    table = act(table, { type: ActionType.BuildNothing })
    return answerPayOff(table)
}
