import { describe, expect, it } from 'vitest'

const sources = import.meta.glob<string>(['../**/*.svelte', '../../app.css'], {
    query: '?raw',
    import: 'default',
    eager: true
})
const layoutSource = import.meta.glob<string>('./tableLayout.svelte.ts', {
    query: '?raw',
    import: 'default',
    eager: true
})['./tableLayout.svelte.ts']

/** The widths the table's script switches its layout at, as `tableLayout.svelte.ts` declares them. */
function scriptThresholds(): string[] {
    const queries = [...layoutSource.matchAll(/new MediaQuery\('([^']+)'\)/g)].map(([, q]) => q)
    return queries.flatMap((query) => [...query.matchAll(/\d+(?:\.\d+)?[a-z]+/g)].map(([v]) => v))
}

/** Every `@media` condition in the title's styles, with the file it sits in. */
function styleQueries(): { file: string; query: string }[] {
    return Object.entries(sources).flatMap(([file, source]) =>
        [...source.matchAll(/@media\s+([^{]+)\{/g)].map(([, query]) => ({
            file,
            query: query.trim()
        }))
    )
}

describe('the table layout widths', () => {
    it('are declared in rem in the script', () => {
        const thresholds = scriptThresholds()
        expect(thresholds).toEqual(['40rem', '64rem'])
    })

    it('are the only widths a style switches at, in rem, as width ranges', () => {
        const thresholds = new Set(scriptThresholds())
        const queries = styleQueries()
        expect(queries.length).toBeGreaterThan(0)
        const strays = queries.filter(({ query }) => {
            const lengths = [...query.matchAll(/\d+(?:\.\d+)?[a-z]*/g)].map(([v]) => v)
            const rangeOnly =
                /^\((?:\d+(?:\.\d+)?rem\s*<=?\s*)?width\s*[<>]=?\s*\d+(?:\.\d+)?rem\)$/
            return !rangeOnly.test(query) || lengths.some((length) => !thresholds.has(length))
        })
        expect(strays).toEqual([])
    })
})
