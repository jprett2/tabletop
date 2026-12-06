import { RailroadId } from '@tabletop/texas-pacific'

export type RailroadStyle = { fill: string; text: string; short: string }

function style(id: RailroadId, short: string, onToken = 'tp-on-railroad'): RailroadStyle {
    return { fill: `var(--tp-railroad-${id.toLowerCase()})`, text: `var(--${onToken})`, short }
}

// The table's short names, as the panels and bands print them.
export const RAILROAD_STYLE: Record<RailroadId, RailroadStyle> = {
    [RailroadId.GHH]: style(RailroadId.GHH, 'GHH'),
    [RailroadId.KATY]: style(RailroadId.KATY, 'KATY'),
    [RailroadId.MP]: style(RailroadId.MP, 'MP'),
    [RailroadId.SP]: style(RailroadId.SP, 'SP', 'tp-on-sp'),
    [RailroadId.TP]: style(RailroadId.TP, 'T&P')
}
