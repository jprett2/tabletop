import { expect, test, type Page } from '@playwright/test'
import { createGame, failOnPageErrors, session, settle, table } from './table.js'

failOnPageErrors()

// Every inline style written on a cube, a player card's figure or anything else on the table
// from now on, as "piece|style".
async function recordMotion(page: Page) {
    await page.evaluate(() => {
        const log: string[] = []
        Reflect.set(window, 'brMotionLog', log)
        const root = document.querySelector('[data-game-ui="iberian-railways"]')
        if (!root) throw Error('No table')
        new MutationObserver((records) => {
            for (const record of records) {
                const target = record.target
                if (!(target instanceof Element)) continue
                // The map's pieces and the players' cards; the map's own zoom is the platform's.
                if (!target.closest('svg.board, [data-players-panel], [data-side-column]')) continue
                const piece = target.matches('rect.cube') ? 'cube' : target.tagName.toLowerCase()
                log.push(`${piece}|${target.getAttribute('style') ?? ''}`)
            }
        }).observe(root, { subtree: true, attributes: true, attributeFilter: ['style'] })
    })
}

async function motionLog(page: Page): Promise<string[]> {
    return page.evaluate(() => {
        const log = Reflect.get(window, 'brMotionLog')
        return Array.isArray(log) ? log.map(String) : []
    })
}

// Nothing is left written on a cube once the table is at rest.
async function expectAtRest(page: Page) {
    const written = await table(page)
        .locator('rect.cube')
        .evaluateAll(
            (cubes) =>
                cubes.filter((cube) =>
                    cube instanceof SVGElement
                        ? ['transform', 'opacity'].some(
                              (property) => cube.style.getPropertyValue(property) !== ''
                          )
                        : false
                ).length
        )
    expect(written).toBe(0)
}

// The seat on the clock starts in Madrid and Toledo, through the session as its buttons do.
async function startInMadrid(page: Page) {
    await page.evaluate(() =>
        window.brSession.chooseAction(window.brSession.actionChoices[0].space)
    )
    await settle(page)
    for (const hexId of ['hex.9-17', 'hex.10-16'] as const) {
        await page.evaluate((hex) => window.brSession.pressHex(hex), hexId)
        await settle(page)
    }
    await page.evaluate(() => window.brSession.buildTrack())
    await settle(page)
}

test('a committed build drops its cubes into their hexes through the state-change animator, and nothing else moves', async ({
    page
}) => {
    await createGame(page)
    await recordMotion(page)
    await startInMadrid(page)
    const log = await motionLog(page)
    expect(
        log.some((line) => /^cube\|.*transform: translate\(0px, -20px\); opacity: 0/.test(line))
    ).toBe(true)
    expect(
        log.some((line) => /^cube\|.*transform: translate\(0px, 0px\); opacity: 1/.test(line))
    ).toBe(true)
    expect(log.filter((line) => !line.startsWith('cube|') && /transform/.test(line))).toEqual([])
    expect(await session(page, (current) => current.gameState.track.length)).toBe(2)
    await expectAtRest(page)
})

test('with reduced motion every change is instant: nothing is drawn ahead or moved', async ({
    page
}) => {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await createGame(page)
    await recordMotion(page)
    await startInMadrid(page)
    expect((await motionLog(page)).filter((line) => line.startsWith('cube|'))).toEqual([])
    expect(await session(page, (current) => current.gameState.track.length)).toBe(2)
    await expectAtRest(page)
})
