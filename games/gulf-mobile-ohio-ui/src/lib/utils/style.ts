import type { RailroadColour } from '@tabletop/gulf-mobile-ohio'

export type ColourStyle = { name: string; fill: string; text: string }

// Each railroad colour as the table draws it: its name, its fill and the text that reads on it.
export const COLOUR_STYLE: Readonly<Record<RailroadColour, ColourStyle>> = {
    green: {
        name: 'Green',
        fill: 'var(--gmo-railroad-green)',
        text: 'var(--gmo-on-railroad-dark)'
    },
    yellow: { name: 'Yellow', fill: 'var(--gmo-railroad-yellow)', text: 'var(--gmo-ink)' },
    red: { name: 'Red', fill: 'var(--gmo-railroad-red)', text: 'var(--gmo-on-railroad-dark)' },
    blue: { name: 'Blue', fill: 'var(--gmo-railroad-blue)', text: 'var(--gmo-on-railroad-dark)' },
    black: {
        name: 'Black',
        fill: 'var(--gmo-railroad-black)',
        text: 'var(--gmo-on-railroad-dark)'
    },
    purple: {
        name: 'Purple',
        fill: 'var(--gmo-railroad-purple)',
        text: 'var(--gmo-on-railroad-dark)'
    }
}
