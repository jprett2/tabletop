import { RailroadId } from '@tabletop/southern-pacific'

// Each railroad's fill and the text drawn on it, as palette tokens. The GH&H's orange takes dark
// text; the others take white.
export type RailroadStyle = { fill: string; text: string }

export const RAILROAD_STYLE: Readonly<Record<RailroadId, RailroadStyle>> = {
    [RailroadId.SP]: { fill: 'var(--sp-rr-sp)', text: 'var(--sp-on-rr-light)' },
    [RailroadId.TP]: { fill: 'var(--sp-rr-tp)', text: 'var(--sp-on-rr-light)' },
    [RailroadId.MP]: { fill: 'var(--sp-rr-mp)', text: 'var(--sp-on-rr-light)' },
    [RailroadId.MKT]: { fill: 'var(--sp-rr-mkt)', text: 'var(--sp-on-rr-light)' },
    [RailroadId.SLSF]: { fill: 'var(--sp-rr-slsf)', text: 'var(--sp-on-rr-light)' },
    [RailroadId.GHH]: { fill: 'var(--sp-rr-ghh)', text: 'var(--sp-on-rr-dark)' }
}
