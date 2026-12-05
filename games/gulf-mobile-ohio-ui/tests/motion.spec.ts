import { expect, test, type Page } from '@playwright/test'
import {
    actionArea,
    failOnPageErrors,
    map,
    openScenario,
    press,
    session,
    settle,
    table
} from './table.js'

failOnPageErrors()

// Contract, Animation plan, after Colorado Midland's motion spec: every inline style written on a
// cube, the certificate or a flyer from now on, as "kind|style", and every flyer drawn. A cube's
// writes also go to a second log, as "hex/railroad|style", so a spec can tell two cubes apart.
async function recordMotion(page: Page) {
    await page.evaluate(() => {
        const log: string[] = []
        const cubeLog: string[] = []
        Reflect.set(window, 'gmoMotionLog', log)
        Reflect.set(window, 'gmoCubeLog', cubeLog)
        const root = document.querySelector('[data-game-ui="gulf-mobile-ohio"]')
        if (!root) throw Error('No table')
        const kindOf = (target: Element) =>
            target.matches('g.cube')
                ? 'cube'
                : target.matches('.cert')
                  ? 'certificate'
                  : target.classList.contains('flyer')
                    ? `flyer ${[...target.classList].find((name) => ['figure', 'cube', 'ring', 'marker'].includes(name)) ?? ''}`
                    : undefined
        new MutationObserver((records) => {
            for (const record of records) {
                const target = record.target
                if (!(target instanceof Element)) continue
                const kind = kindOf(target)
                if (kind) log.push(`${kind}|${target.getAttribute('style') ?? ''}`)
                if (kind === 'cube') {
                    const hexId = target.closest('[data-cubes]')?.getAttribute('data-cubes')
                    const railroadId = target
                        .querySelector('[data-railroad]')
                        ?.getAttribute('data-railroad')
                    cubeLog.push(`${hexId}/${railroadId}|${target.getAttribute('style') ?? ''}`)
                }
            }
        }).observe(root, { subtree: true, attributes: true, attributeFilter: ['style'] })
        new MutationObserver((records) => {
            for (const record of records) {
                for (const node of record.addedNodes) {
                    if (node instanceof Element && node.classList.contains('flyer')) {
                        log.push(`drawn ${node.className} ${node.textContent ?? ''}`.trim())
                    }
                }
            }
        }).observe(root, { subtree: true, childList: true })
    })
}

async function motionLog(page: Page, name = 'gmoMotionLog'): Promise<string[]> {
    return page.evaluate((name) => {
        const log = Reflect.get(window, name)
        return Array.isArray(log) ? log.map(String) : []
    }, name)
}

// Nothing is left moving or written once the table is at rest.
async function expectAtRest(page: Page) {
    await expect(table(page).locator('.motion-layer .flyer')).toHaveCount(0)
    const written = await map(page)
        .locator('g.cube')
        .evaluateAll((cubes) => cubes.filter((cube) => cube.getAttribute('style')).length)
    expect(written).toBe(0)
}

test('a placed cube drops into its hex through the state-change animator, and its VP flies to the placer', async ({
    page
}) => {
    await openScenario(page, 'Charter build')
    await recordMotion(page)
    await press(page, map(page).locator('[data-pick]').first())
    await expect.poll(async () => (await motionLog(page)).length).toBeGreaterThan(0)
    await settle(page)
    const log = await motionLog(page)
    // The cube is drawn above its hex and unseen, then lands.
    expect(
        log.some((line) => /^cube\|transform: translate\(0px, -26px\); opacity: 0/.test(line))
    ).toBe(true)
    await expect
        .poll(async () =>
            (await motionLog(page)).some((line) =>
                /^cube\|transform: translate\(0px, 0px\); opacity: 1/.test(line)
            )
        )
        .toBe(true)
    await expect.poll(() => session(page, (s) => s.motion.flyers.length)).toBe(0)
    await expectAtRest(page)
})

test('two cubes replayed from History in one jump each drop into their hex, the second after the first has landed', async ({
    page
}) => {
    await openScenario(page, 'Charter build')
    const [first, second] = await session(page, (s) =>
        s.actions.flatMap((action, index) => (action.type === 'PlaceCube' ? [index] : []))
    )
    expect(second).toBeGreaterThan(first)
    await page.evaluate((index) => window.gmoSession.history.goToBeforeAction(index), first)
    await settle(page)
    await recordMotion(page)
    // One jump through both placements: the platform plays them as one step per action.
    await page.evaluate(
        (index) =>
            window.gmoSession.history.goToActionIndex(index, {
                exact: true,
                animationIntent: 'full-action'
            }),
        second
    )
    await settle(page)
    // A write is "hex/railroad|style", the style as the cube's attribute holds it.
    const lifted = 'transform: translate(0px, -26px); opacity: 0;'
    const landed = 'transform: translate(0px, 0px); opacity: 1;'
    const landedCubes = (log: string[]) =>
        new Set(log.filter((line) => line.endsWith(`|${landed}`)).map((line) => line.split('|')[0]))
    await expect.poll(async () => landedCubes(await motionLog(page, 'gmoCubeLog')).size).toBe(2)
    const log = await motionLog(page, 'gmoCubeLog')
    const cubes = [...new Set(log.map((line) => line.split('|')[0]))]
    expect(cubes).toHaveLength(2)
    const [one, two] = cubes
    const at = (cube: string, style: string) => log.indexOf(`${cube}|${style}`)
    for (const cube of cubes) {
        expect(at(cube, lifted)).toBeGreaterThanOrEqual(0)
        expect(at(cube, landed)).toBeGreaterThan(at(cube, lifted))
    }
    // The second cube is first written once the first has landed.
    expect(log.findIndex((line) => line.startsWith(`${two}|`))).toBeGreaterThan(at(one, landed))
    await expect.poll(() => session(page, (s) => s.motion.flyers.length)).toBe(0)
    await expectAtRest(page)
})

test('a won Charter’s certificate slides to its winner on desktop as the last seat drops out', async ({
    page,
    isMobile
}) => {
    test.skip(isMobile, 'A phone draws no certificate')
    await openScenario(page, 'First action')
    const area = actionArea(page)
    await press(page, area.getByRole('button', { name: 'Charter Line A' }))
    for (let raise = 0; raise < 9; raise++) {
        await area.getByRole('button', { name: 'Raise the bid' }).click()
    }
    await press(page, area.getByRole('button', { name: 'Bid $9' }))
    await press(page, area.getByRole('button', { name: 'Drop out' }))
    await press(page, area.getByRole('button', { name: 'Drop out' }))
    await recordMotion(page)
    await press(page, area.getByRole('button', { name: 'Drop out' }))
    await expect(area.locator('.band').first()).toHaveText(/^\s*Line A · Build: \$9 left\s*$/)
    const slid = (await motionLog(page)).filter((line) => line.startsWith('certificate|'))
    expect(slid.length).toBeGreaterThan(2)
    expect(slid.some((line) => /translate\(-?\d+(\.\d+)?px, \d+(\.\d+)?px\)/.test(line))).toBe(true)
    await expectAtRest(page)
})

test('a bid ticks up and the gold ring slides to the next bidder', async ({ page }) => {
    await openScenario(page, 'First action')
    const area = actionArea(page)
    await press(page, area.getByRole('button', { name: 'Charter Line A' }))
    await recordMotion(page)
    await press(page, area.getByRole('button', { name: /^Bid \$\d+$/ }))
    await expect
        .poll(async () =>
            (await motionLog(page)).some((line) => line.startsWith('drawn flyer ring'))
        )
        .toBe(true)
    await expect(table(page).locator('.motion-layer .flyer')).toHaveCount(0)
})

test('dividends replayed from History send "+$n" to each player and the marker back to Start', async ({
    page,
    isMobile
}) => {
    test.skip(isMobile, 'The status block is beside the map on a desktop')
    await openScenario(page, 'Dividends paid')
    await page.evaluate(async () => {
        const index = window.gmoSession.actions.findIndex(
            (action) => action.type === 'PayDividends'
        )
        await window.gmoSession.history.goToBeforeAction(index)
    })
    await settle(page)
    await recordMotion(page)
    await page.evaluate(() => window.gmoSession.history.goToNextAction(true))
    await settle(page)
    await expect
        .poll(async () =>
            (await motionLog(page)).filter((line) => line.startsWith('drawn flyer figure'))
        )
        .not.toEqual([])
    const log = await motionLog(page)
    expect(
        log
            .filter((line) => line.startsWith('drawn flyer figure'))
            .every((line) => /\+\$\d+$/.test(line))
    ).toBe(true)
    expect(log.some((line) => line.startsWith('drawn flyer marker'))).toBe(true)
    await expectAtRest(page)
})

test('with reduced motion every change is instant: nothing is drawn ahead or moved', async ({
    page
}) => {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await openScenario(page, 'Charter build')
    await recordMotion(page)
    const before = await session(page, (s) => s.gameState.actionCount)
    await press(page, map(page).locator('[data-pick]').first())
    await expect.poll(() => session(page, (s) => s.gameState.actionCount)).toBeGreaterThan(before)
    expect(await motionLog(page)).toEqual([])
    await expectAtRest(page)
})
