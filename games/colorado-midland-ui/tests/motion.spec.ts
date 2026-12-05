import { expect, test, type Page } from '@playwright/test'
import {
    actionArea,
    createGame,
    failOnPageErrors,
    map,
    openScenario,
    press,
    session,
    settle,
    table
} from './table.js'

failOnPageErrors()

// Every inline style written on a cube or a flyer from now on, as "class|style".
async function recordMotion(page: Page) {
    await page.evaluate(() => {
        const log: string[] = []
        Reflect.set(window, 'cmMotionLog', log)
        const root = document.querySelector('[data-game-ui="colorado-midland"]')
        if (!root) throw Error('No table')
        new MutationObserver((records) => {
            for (const record of records) {
                const target = record.target
                if (!(target instanceof Element)) continue
                const kind = target.classList.contains('cube')
                    ? 'cube'
                    : target.matches('li.row')
                      ? 'row'
                      : target.classList.contains('flyer')
                        ? `flyer ${[...target.classList].find((name) => ['figure', 'claim', 'locomotive'].includes(name)) ?? ''}`
                        : undefined
                if (kind) log.push(`${kind}|${target.getAttribute('style') ?? ''}`)
            }
        }).observe(root, { subtree: true, attributes: true, attributeFilter: ['style'] })
        // A flyer is drawn with its first pose; count its drawing too.
        new MutationObserver((records) => {
            for (const record of records) {
                for (const node of record.addedNodes) {
                    if (node instanceof Element && node.classList.contains('flyer')) {
                        log.push(`drawn ${node.className}`)
                    }
                }
            }
        }).observe(root, { subtree: true, childList: true })
    })
}

async function motionLog(page: Page): Promise<string[]> {
    return page.evaluate(() => {
        const log = Reflect.get(window, 'cmMotionLog')
        return Array.isArray(log) ? log.map(String) : []
    })
}

// Nothing is left moving or written once the table is at rest.
async function expectAtRest(page: Page) {
    await expect(table(page).locator('.motion-layer .flyer')).toHaveCount(0)
    const written = await map(page)
        .locator('g.cube[style]')
        .evaluateAll((cubes) => cubes.filter((cube) => cube.getAttribute('style')).length)
    expect(written).toBe(0)
}

async function chooseBlueAndPlaceAClaim(page: Page) {
    await press(page, actionArea(page).getByRole('button', { name: 'Blue', exact: true }))
    await press(page, actionArea(page).getByRole('button').first())
}

test('the start cube drops into its city and a placed claim slides to the Mine Track, through the state-change animator', async ({
    page
}, testInfo) => {
    await createGame(page)
    await recordMotion(page)
    await chooseBlueAndPlaceAClaim(page)
    const log = await motionLog(page)
    // The cube is drawn above its hex and unseen, then lands.
    expect(
        log.some((line) => /^cube\|transform: translate\(0px, -26px\); opacity: 0/.test(line))
    ).toBe(true)
    expect(
        log.some((line) => /^cube\|transform: translate\(0px, 0px\); opacity: 1/.test(line))
    ).toBe(true)
    // A flight shows where both its ends are on screen: on a phone the Mine Track is below the
    // map, so the claim lands there without one.
    const slid = log.filter((line) => line.startsWith('flyer claim')).length
    if (testInfo.project.name === 'desktop') {
        expect(log.some((line) => line.startsWith('drawn flyer claim'))).toBe(true)
        expect(slid).toBeGreaterThan(2)
    } else {
        expect(slid).toBe(0)
    }
    await expectAtRest(page)
})

test('a round’s end replayed from History pulses the scoring rows, then fades the closed ones and slides the rest up', async ({
    page
}, testInfo) => {
    test.skip(testInfo.project.name !== 'desktop', 'The Mine Track is beside the map on a desktop')
    await openScenario(page, 'Refill')
    await page.evaluate(async () => {
        const index = window.cmSession.actions.findIndex((action) => action.type === 'ScoreMines')
        await window.cmSession.history.goToBeforeAction(index)
    })
    await settle(page)
    await recordMotion(page)
    // The scoring and the closing are system actions, replayed in one go with the state on
    // screen held: the closing's rows still move after the scoring's.
    await page.evaluate(() => window.cmSession.history.goToNextAction(true))
    await settle(page)
    const rows = (await motionLog(page)).filter((line) => line.startsWith('row|'))
    const pulsed = rows.findIndex((line) => /scale\(1\.0[1-4]/.test(line))
    const faded = rows.findIndex((line) => /opacity: 0[;.]/.test(line))
    const slid = rows.findIndex((line) => /translate\(0px, -\d/.test(line))
    expect(pulsed).toBeGreaterThanOrEqual(0)
    expect(faded).toBeGreaterThan(pulsed)
    expect(slid).toBeGreaterThan(pulsed)
    expect(await session(page, (s) => s.isViewingHistory)).toBe(true)
    // Every style the motion wrote on the rows is gone again.
    const written = await table(page)
        .locator('li.row')
        .evaluateAll((items) => items.filter((item) => item.getAttribute('style')).length)
    expect(written).toBe(0)
})

test('with reduced motion every change is instant: nothing is drawn ahead or moved', async ({
    page
}) => {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await createGame(page)
    await recordMotion(page)
    await chooseBlueAndPlaceAClaim(page)
    expect(await motionLog(page)).toEqual([])
    expect(await session(page, (s) => s.gameState.track)).not.toEqual({})
    await expectAtRest(page)
})

test('the map’s names keep still while a zoom glides, and change once it settles', async ({
    page
}, testInfo) => {
    test.skip(testInfo.project.name !== 'desktop', 'The desktop frame zooms from the whole map')
    await createGame(page)
    const zoomIn = table(page).getByRole('button', { name: 'Zoom in' })
    for (let press = 0; press < 5; press++) {
        await page.evaluate(() => {
            const frames: { width: number; names: number }[] = []
            Reflect.set(window, 'cmZoomFrames', frames)
            const started = performance.now()
            const sample = () => {
                const hex = document.querySelector(
                    '[data-game-ui="colorado-midland"] svg.board polygon'
                )
                frames.push({
                    width: hex?.getBoundingClientRect().width ?? 0,
                    names: document.querySelectorAll(
                        '[data-game-ui="colorado-midland"] svg.board text.name'
                    ).length
                })
                if (performance.now() - started < 1200) requestAnimationFrame(sample)
            }
            requestAnimationFrame(sample)
        })
        await zoomIn.click()
        await page.waitForTimeout(1300)
        const frames = await page.evaluate(() => {
            const recorded = Reflect.get(window, 'cmZoomFrames')
            return Array.isArray(recorded)
                ? recorded.map((frame) => ({
                      width: Number(frame.width),
                      names: Number(frame.names)
                  }))
                : []
        })
        expect(frames.length).toBeGreaterThan(10)
        // While the view moves from one frame to the next, the names drawn stay the same.
        frames.slice(1).forEach((frame, index) => {
            const before = frames[index]
            if (before && Math.abs(frame.width - before.width) > 0.01) {
                expect(frame.names, `frame ${index + 1}`).toBe(before.names)
            }
        })
        // Over the whole zoom, the names drawn change at most once.
        const changes = frames
            .slice(1)
            .filter((frame, index) => frame.names !== frames[index]?.names)
        expect(changes.length).toBeLessThanOrEqual(1)
    }
    await expect.poll(() => map(page).locator('text.name').count()).toBeGreaterThan(0)
})

test('no map name is drawn on load from a scale the view has not settled at', async ({
    page
}, testInfo) => {
    test.skip(testInfo.project.name !== 'desktop', 'The desktop frame fits the whole map')
    // Every frame from the board's first: the names drawn and a hex's drawn width.
    await page.addInitScript(() => {
        const frames: { width: number; names: number }[] = []
        Reflect.set(window, 'cmLoadFrames', frames)
        const sample = () => {
            const board = document.querySelector('[data-game-ui="colorado-midland"] svg.board')
            if (board) {
                frames.push({
                    width: board.querySelector('polygon')?.getBoundingClientRect().width ?? 0,
                    names: board.querySelectorAll('text.name').length
                })
            }
            requestAnimationFrame(sample)
        }
        requestAnimationFrame(sample)
    })
    await createGame(page)
    await page.waitForTimeout(600)
    const frames = await page.evaluate(() => {
        const recorded = Reflect.get(window, 'cmLoadFrames')
        return Array.isArray(recorded)
            ? recorded.map((frame) => ({ width: Number(frame.width), names: Number(frame.names) }))
            : []
    })
    expect(frames.length).toBeGreaterThan(10)
    // Names, once drawn, go only with a change of the view, never over a hex size they were
    // already drawn at.
    frames.slice(1).forEach((frame, index) => {
        const before = frames[index]
        if (before && before.names > 0 && frame.names === 0) {
            expect(Math.abs(frame.width - before.width), `frame ${index + 1}`).toBeGreaterThan(0.01)
        }
    })
})
