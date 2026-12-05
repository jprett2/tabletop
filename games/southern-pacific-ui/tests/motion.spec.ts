import { expect, test, type Page } from '@playwright/test'
import { actionBox, openScenario } from './harness.js'

// The other specs run with reduced motion (playwright.config.ts); these see full motion.
test.use({ reducedMotion: 'no-preference' })

// Contract, Animation plan: each motion plays through the state-change animator on the drawn
// table, leaves no style behind once the new state is shown, and is instant under reduced motion.

type Frame = { cubeLift: number; turning: number; flyers: string[]; tokenScale: number }

// Samples the table every animation frame until stopped: how far any link box is lifted, how
// many city discs are turned, the flyers on the motion layer and any auction token's scale.
async function sample(page: Page) {
    await page.evaluate(() => {
        const frames: Frame[] = []
        const read = () => {
            const lifts = [...document.querySelectorAll<SVGElement>('svg.board .link-box')].map(
                (box) => {
                    const match = /translate\(0px, (-?[\d.]+)px\)/.exec(box.style.transform)
                    return match ? Math.abs(Number(match[1])) : 0
                }
            )
            const turning = [...document.querySelectorAll<SVGElement>('svg.board .mark')].filter(
                (mark) => /scale\(0/.test(mark.style.transform)
            ).length
            const flyers = [...document.querySelectorAll<HTMLElement>('.motion-layer .flyer')].map(
                (flyer) => `${flyer.className.split(' ')[1] ?? ''}:${flyer.textContent?.trim()}`
            )
            const scales = [...document.querySelectorAll<HTMLElement>('.tokens .token')].map(
                (token) => Number(/scale\(([\d.]+)\)/.exec(token.style.transform)?.[1] ?? 1)
            )
            frames.push({
                cubeLift: Math.max(0, ...lifts),
                turning,
                flyers,
                tokenScale: Math.max(1, ...scales)
            })
            if (!Reflect.get(window, 'stopSampling')) requestAnimationFrame(read)
        }
        Reflect.set(window, 'stopSampling', false)
        Reflect.set(window, 'motionFrames', frames)
        requestAnimationFrame(read)
    })
}

async function frames(page: Page): Promise<Frame[]> {
    await page.waitForTimeout(1500)
    return page.evaluate(() => {
        Reflect.set(window, 'stopSampling', true)
        const found: unknown = Reflect.get(window, 'motionFrames')
        return Array.isArray(found) ? found : []
    })
}

// No style the motion wrote is left on the table, and the layer is empty.
async function expectAtRest(page: Page) {
    await expect(page.locator('.motion-layer .flyer')).toHaveCount(0)
    const styled = await page.evaluate(
        () =>
            [
                ...document.querySelectorAll<HTMLElement | SVGElement>(
                    '[data-testid="sp-table"] .link-box, [data-testid="sp-table"] .mark, [data-testid="sp-table"] .token, [data-testid="sp-table"] .president-mark, [data-testid="sp-table"] .card-mark'
                )
            ].filter((element) => element.style.transform !== '' || element.style.opacity !== '')
                .length
    )
    expect(styled).toBe(0)
}

test('a built cube drops into its link box and the discs it changes turn, then the table rests', async ({
    page
}) => {
    await openScenario(page, 'Building with rings')
    await sample(page)
    await page.locator('[data-link][aria-label$=" $5"]').first().click()
    const seen = await frames(page)
    expect(Math.max(...seen.map((frame) => frame.cubeLift))).toBeGreaterThan(5)
    // The drop starts out of its box and ends in it.
    expect(seen.at(-1)?.cubeLift).toBe(0)
    // A new link reaches a new city, whose value (and any other railroad's there) changes.
    expect(Math.max(...seen.map((frame) => frame.turning))).toBeGreaterThan(0)
    await expectAtRest(page)
})

// Every drawing of the sold link's box, the map's own and the sale halo's copy over it, each frame:
// its colour, whether it is out of sight (unseen or lifted), and whether any motion style is on it.
type SaleBox = { fill: string; away: boolean; styled: boolean }

async function sampleSoldBox(page: Page) {
    await page.evaluate(() => {
        const outline = document.querySelector<SVGRectElement>(
            'svg.board .emphasis rect[stroke="var(--sp-sale-outline)"]'
        )
        if (!outline) throw new Error('no sale on the map')
        const middle = {
            x: outline.x.baseVal.value + outline.width.baseVal.value / 2,
            y: outline.y.baseVal.value + outline.height.baseVal.value / 2
        }
        const frames: SaleBox[][] = []
        const read = () => {
            const boxes = [...document.querySelectorAll<SVGRectElement>('svg.board .link-box')]
                .filter((box) => {
                    const x = box.x.baseVal.value + box.width.baseVal.value / 2
                    const y = box.y.baseVal.value + box.height.baseVal.value / 2
                    return Math.abs(x - middle.x) < 0.5 && Math.abs(y - middle.y) < 0.5
                })
                .map((box) => {
                    const lift = /translate\(0px, (-?[\d.]+)px\)/.exec(box.style.transform)
                    const unseen = box.style.opacity !== '' && Number(box.style.opacity) < 0.05
                    const lifted = lift !== null && Math.abs(Number(lift[1])) > 1
                    return {
                        fill: box.getAttribute('fill') ?? '',
                        away: unseen || lifted,
                        styled: box.style.transform !== '' || box.style.opacity !== ''
                    }
                })
            frames.push(boxes)
            if (!Reflect.get(window, 'stopSampling')) requestAnimationFrame(read)
        }
        Reflect.set(window, 'stopSampling', false)
        Reflect.set(window, 'saleFrames', frames)
        read()
    })
}

async function soldBoxFrames(page: Page): Promise<SaleBox[][]> {
    await page.waitForTimeout(1500)
    return page.evaluate(() => {
        Reflect.set(window, 'stopSampling', true)
        const found: unknown = Reflect.get(window, 'saleFrames')
        return Array.isArray(found) ? found : []
    })
}

test('a sale: every drawing of the sold link’s box, the halo’s copy too, is out of sight as the seller’s cube lifts, then rests with the buyer’s', async ({
    page
}) => {
    await openScenario(page, 'Sale offer')
    await sampleSoldBox(page)
    await actionBox(page)
        .getByRole('button', { name: /^Accept \$\d+$/ })
        .click()
    const seen = await soldBoxFrames(page)
    // Under offer, the map draws the seller's cube once and the sale halo once more over it.
    const [before] = seen
    expect(before).toHaveLength(2)
    const seller = before[0].fill
    expect(before.every((box) => box.fill === seller)).toBe(true)
    // From the first frame the buyer's cube is in the box, every drawing of it is out of sight.
    const changed = seen.findIndex((boxes) => boxes.some((box) => box.fill !== seller))
    expect(changed).toBeGreaterThan(0)
    expect(seen[changed]).toHaveLength(2)
    for (const box of seen[changed]) expect(box.away).toBe(true)
    // Then the buyer's cube drops in: every drawing is in its box before the sale is over.
    expect(
        seen.some((boxes) => boxes.length === 2 && boxes.every((box) => !box.away && box.styled))
    ).toBe(true)
    // Once the new state is shown the halo is gone and the map's own box rests with the buyer's cube.
    const last = seen.at(-1) ?? []
    expect(last).toHaveLength(1)
    expect(last[0].fill).not.toBe(seller)
    expect(last[0].styled).toBe(false)
    await expectAtRest(page)
})

test('a dividend rises from the railroad’s card to each holder’s cash', async ({ page }) => {
    await openScenario(page, 'Pay dividends')
    await sample(page)
    await actionBox(page)
        .getByRole('button', { name: /^Pay \$\d+ a share$/ })
        .click()
    const seen = await frames(page)
    const figures = seen.map((frame) => frame.flyers.filter((flyer) => flyer.startsWith('figure:')))
    // One amount a holder, three holders or more, each a plain "+$n".
    expect(Math.max(...figures.map((shown) => shown.length))).toBeGreaterThanOrEqual(3)
    for (const figure of figures.flat()) expect(figure).toMatch(/^figure:\+\$\d+$/)
    await expectAtRest(page)
})

test('a bid pops on its token, and a pass fades the token’s colour', async ({ page }) => {
    await openScenario(page, 'Initial auction')
    await sample(page)
    const box = actionBox(page)
    const field = box.getByRole('spinbutton')
    const lowest = Number(await field.getAttribute('min'))
    await box.getByRole('button', { name: `Bid $${lowest}`, exact: true }).click()
    const bid = await frames(page)
    expect(Math.max(...bid.map((frame) => frame.tokenScale))).toBeGreaterThan(1.05)
    await expectAtRest(page)

    await sample(page)
    await box.getByRole('button', { name: 'Pass', exact: true }).click()
    const passed = await frames(page)
    expect(passed.some((frame) => frame.flyers.some((flyer) => flyer.startsWith('chip:')))).toBe(
        true
    )
    await expectAtRest(page)
})

test('with reduced motion every change is instant: nothing is written on the table', async ({
    page
}) => {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await openScenario(page, 'Building with rings')
    await sample(page)
    await page.locator('[data-link][aria-label$=" $5"]').first().click()
    const seen = await frames(page)
    expect(seen.every((frame) => frame.cubeLift === 0 && frame.turning === 0)).toBe(true)
    expect(seen.every((frame) => frame.flyers.length === 0)).toBe(true)
    await expectAtRest(page)
})
