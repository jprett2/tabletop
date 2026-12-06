import { expect, test, type Page } from '@playwright/test'
import type { HexId } from '@tabletop/balkan-railways'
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

// The Istanbul Approach a lone cube may start in, for $0 and no loan, so no pay-off step follows
// and the build's turn ends in the same change.
const APPROACH: HexId = 'hex.12-40'

// Every inline style written on a moving piece from now on, as "piece|style", and each flyer
// drawn.
async function recordMotion(page: Page) {
    await page.evaluate(() => {
        const log: string[] = []
        Reflect.set(window, 'brMotionLog', log)
        const root = document.querySelector('[data-game-ui="balkan-railways"]')
        if (!root) throw Error('No table')
        const PIECES: [string, string][] = [
            ['rect.cube', 'cube'],
            ['[data-limit-marker]', 'limit'],
            ['g.locomotive-piece', 'locomotive'],
            ['[data-route-lit]', 'route'],
            ['[data-card]', 'card'],
            ['.flyer', 'flyer']
        ]
        new MutationObserver((records) => {
            for (const record of records) {
                const target = record.target
                if (!(target instanceof Element)) continue
                const piece = PIECES.find(([selector]) => target.matches(selector))
                if (piece) log.push(`${piece[1]}|${target.getAttribute('style') ?? ''}`)
            }
        }).observe(root, { subtree: true, attributes: true, attributeFilter: ['style'] })
        new MutationObserver((records) => {
            for (const record of records) {
                for (const node of record.addedNodes) {
                    if (node instanceof Element && node.classList.contains('flyer')) {
                        log.push(`drawn flyer ${node.textContent?.trim() ?? ''}`)
                    }
                }
            }
        }).observe(root, { subtree: true, childList: true })
    })
}

async function motionLog(page: Page): Promise<string[]> {
    return page.evaluate(() => {
        const log = Reflect.get(window, 'brMotionLog')
        return Array.isArray(log) ? log.map(String) : []
    })
}

// Nothing is left moving or written once the table is at rest.
async function expectAtRest(page: Page) {
    await expect(table(page).locator('.motion-layer .flyer')).toHaveCount(0)
    await expect(table(page).locator('[data-route-light]')).toHaveCount(0)
    const written = await table(page)
        .locator('rect.cube, g.locomotive-piece, [data-limit-marker], [data-card], [data-player]')
        .evaluateAll(
            (pieces) =>
                pieces.filter((piece) =>
                    piece instanceof HTMLElement || piece instanceof SVGElement
                        ? ['transform', 'opacity', 'background-color', 'color'].some(
                              (property) => piece.style.getPropertyValue(property) !== ''
                          )
                        : false
                ).length
        )
    expect(written).toBe(0)
}

// The seat on the clock chooses Start through the session, as its button does; on a phone the
// paged columns stay on the game's page.
async function chooseStart(page: Page) {
    await page.evaluate(async () => {
        const start = window.brSession.actionChoices.find((each) => String(each.space) === 'start')
        if (start) await window.brSession.chooseAction(start.space)
    })
    await settle(page)
}

// The seat stages a lone cube in the Approach and builds it, as the map and Build button do.
async function buildInTheApproach(page: Page) {
    await page.evaluate((hexId) => window.brSession.pressHex(hexId), APPROACH)
    await settle(page)
    await expect(actionArea(page).getByRole('button', { name: /^Build 1/ })).toBeEnabled()
    await page.evaluate(() => window.brSession.buildTrack())
    await settle(page)
}

async function startInTheApproach(page: Page) {
    await chooseStart(page)
    await buildInTheApproach(page)
}

test('a built cube drops into its hex, the locomotive slides to its box and the build limit steps up, through the state-change animator', async ({
    page
}) => {
    await createGame(page)
    await recordMotion(page)
    await chooseStart(page)
    const chosen = await motionLog(page)
    expect(
        chosen.some((line) => /^locomotive\|transform: translate\(-[\d.]+px, 0px\)/.test(line))
    ).toBe(true)
    await buildInTheApproach(page)
    const log = await motionLog(page)
    // The cube is drawn above its hex and unseen, then lands.
    expect(
        log.some((line) => /^cube\|.*transform: translate\(0px, -26px\); opacity: 0/.test(line))
    ).toBe(true)
    expect(
        log.some((line) => /^cube\|.*transform: translate\(0px, 0px\); opacity: 1/.test(line))
    ).toBe(true)
    // The turn ends in the same change and the build limit's marker steps one box up.
    const dropped = log.findIndex((line) => line.startsWith('cube|'))
    const stepped = log.findIndex((line) => /^limit\|transform: translate\(26px, 0px\)/.test(line))
    expect(stepped).toBeGreaterThan(dropped)
    expect(await session(page, (s) => s.gameState.buildLimit)).toBe(4)
    await expectAtRest(page)
})

test('a replay of several actions plays per action: the cube drops in its step and the build limit steps in a later one, and the silent swaps around it move nothing', async ({
    page
}, testInfo) => {
    test.skip(testInfo.project.name !== 'desktop', 'History replays the same way on a phone')
    await createGame(page)
    await startInTheApproach(page)
    await recordMotion(page)
    // The platform's replay of a range: a silent swap to before the build, the build and the
    // system actions after it as one animated change of one step an action, a silent swap back.
    await page.evaluate(async () => {
        const actions = window.brSession.actions
        const build = actions.findIndex((action) => action.type === 'BuildTrack')
        const end = actions.findIndex((action) => action.type === 'EndTurn')
        await window.brSession.history.replayRange(build, end, { holdMs: 100 })
    })
    await settle(page)
    await expect.poll(() => session(page, (s) => s.isViewingHistory)).toBe(false)
    const log = await motionLog(page)
    const dropped = log.findIndex((line) => /^cube\|.*translate\(0px, -26px\)/.test(line))
    const landed = log.findIndex((line) => /^cube\|.*translate\(0px, 0px\); opacity: 1/.test(line))
    const stepped = log.findIndex((line) => /^limit\|transform: translate\(26px, 0px\)/.test(line))
    expect(dropped).toBe(0)
    expect(landed).toBeGreaterThan(dropped)
    expect(stepped).toBeGreaterThan(landed)
    // Neither silent swap popped a cube or moved a piece of its own.
    expect(log.some((line) => line.includes('scale('))).toBe(false)
    await expectAtRest(page)
})

test('with reduced motion every change is instant: nothing is drawn ahead or moved', async ({
    page
}) => {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await createGame(page)
    await recordMotion(page)
    await startInTheApproach(page)
    expect(await motionLog(page)).toEqual([])
    expect(await session(page, (s) => s.gameState.track.length)).toBe(1)
    await expectAtRest(page)
})

test('the Orient Express route lights railway by railway, then each gain rises to its owner', async ({
    page
}, testInfo) => {
    test.skip(testInfo.project.name !== 'desktop', 'The whole route is on screen on a desktop')
    await openScenario(page, 'Orient express pick')
    await page.evaluate(() => {
        const current = window.brSession
        for (let picks = 0; picks < 20 && !current.routeWhole; picks++) {
            const [next] = current.routeCandidates
            if (!next) break
            current.pickRailway(next)
        }
    })
    await expect.poll(() => session(page, (s) => s.routeWhole)).toBe(true)
    await recordMotion(page)
    await press(page, actionArea(page).getByRole('button', { name: 'Confirm route' }))
    const log = await motionLog(page)
    // The railways light first; each gain is drawn unseen and shows only once they have.
    const lit = log.findIndex((line) => /^route\|opacity: 1/.test(line))
    const rises = log.findIndex((line) => /^flyer\|.*opacity: 0\.[1-9]/.test(line))
    expect(lit).toBeGreaterThanOrEqual(0)
    expect(log.some((line) => /^drawn flyer \+\$\d/.test(line))).toBe(true)
    expect(rises).toBeGreaterThan(lit)
    await expectAtRest(page)
})

test('a bought card turns edge-on and back to show its owner', async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== 'desktop', 'The cards sit under the map on a desktop')
    await createGame(page)
    await press(page, actionArea(page).getByRole('button', { name: 'Purchase', exact: true }))
    await recordMotion(page)
    await press(page, table(page).locator('[data-cards-panel] [data-buyable="true"]').first())
    const log = await motionLog(page)
    expect(log.some((line) => /^card\|transform: scaleX\(0\.\d/.test(line))).toBe(true)
    expect(log.some((line) => /^card\|transform: scaleX\(1\)/.test(line))).toBe(true)
    await expectAtRest(page)
})

test('the map’s names are all drawn from the board’s first frame and none flickers while it settles or zooms', async ({
    page
}, testInfo) => {
    test.skip(testInfo.project.name !== 'desktop', 'The desktop frame fits the whole map')
    // Every frame from the board's first: the names drawn and a hex's drawn width.
    await page.addInitScript(() => {
        const frames: { width: number; names: number }[] = []
        Reflect.set(window, 'brFrames', frames)
        const sample = () => {
            const board = document.querySelector('[data-game-ui="balkan-railways"] svg.board')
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
    const zoomIn = table(page).getByRole('button', { name: 'Zoom in' })
    for (let step = 0; step < 3; step++) {
        await zoomIn.click()
        await page.waitForTimeout(500)
    }
    const frames = await page.evaluate(() => {
        const recorded = Reflect.get(window, 'brFrames')
        return Array.isArray(recorded)
            ? recorded.map((frame) => ({ width: Number(frame.width), names: Number(frame.names) }))
            : []
    })
    expect(frames.length).toBeGreaterThan(20)
    // The view moved, and the names drawn never changed on its way.
    const widths = new Set(frames.map((frame) => Math.round(frame.width)))
    expect(widths.size).toBeGreaterThan(2)
    const counts = new Set(frames.map((frame) => frame.names))
    expect([...counts]).toEqual([await map(page).locator('text.name').count()])
    expect([...counts][0]).toBeGreaterThan(0)
})
