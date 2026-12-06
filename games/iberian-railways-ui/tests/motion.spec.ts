import { expect, test, type Page } from '@playwright/test'
import { createGame, failOnPageErrors, session, settle, table } from './table.js'

failOnPageErrors()

// Every inline style written on a cube, a player card's figure or anything else on the table
// from now on, as "piece|style"; and each loans or income figure a player card shows, as
// "figure|player|label|text|ahead" when the motion counts it ahead of the state on show, or
// "|shown" when it is the state's own.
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
        const panel = root.querySelector('[data-players-panel]')
        if (!panel) throw Error('No players panel')
        new MutationObserver((records) => {
            for (const record of records) {
                const node =
                    record.target instanceof Element ? record.target : record.target.parentElement
                const figure = node?.closest('[data-player] dl > div')
                const playerId = figure?.closest('[data-player]')?.getAttribute('data-player')
                const label = figure?.querySelector('dt')?.textContent ?? ''
                const field = label === 'Loans' ? 'loans' : label === 'Income' ? 'income' : ''
                if (!figure || !playerId || !field) continue
                const text = figure.querySelector('dd')?.textContent ?? ''
                const state = window.brSession.gameState.getPlayerState(playerId)
                const ahead = Number(text.replace(/\D/g, '')) !== state[field]
                log.push(`figure|${playerId}|${label}|${text}|${ahead ? 'ahead' : 'shown'}`)
            }
        }).observe(panel, { subtree: true, characterData: true, childList: true })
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

test('a replay of several actions plays per action: the cubes drop in their step and a later step counts its own figure, and the silent swaps around it move nothing', async ({
    page
}, testInfo) => {
    test.skip(testInfo.project.name !== 'desktop', 'History replays the same way on a phone')
    await createGame(page)
    await startInMadrid(page)
    await page.evaluate(() => window.brSession.keepLoans())
    await settle(page)
    // The next seat chooses Purchase and buys a card, with a loan, as its buttons do.
    await page.evaluate(async () => {
        const current = window.brSession
        const purchase = current.actionChoices.find((each) => String(each.space) === 'purchase')
        if (purchase) await current.chooseAction(purchase.space)
    })
    await settle(page)
    await page.evaluate(async () => {
        const current = window.brSession
        const [card] = current.buyableCards
        if (card) current.pickCard(card.cardId)
        await current.buy()
    })
    await settle(page)
    const [builder, buyer] = await session(page, (current) =>
        ['BuildTrack', 'PurchaseInterest'].map(
            (type) => current.actions.find((action) => action.type === type)?.playerId ?? ''
        )
    )
    expect(buyer).not.toBe('')
    expect(buyer).not.toBe(builder)
    expect(await session(page, (current) => current.gameState.track.length)).toBe(2)
    await recordMotion(page)
    // The platform's replay of a range: a silent swap to before the build, the build and every
    // action up to the purchase as one animated change of one step an action, a silent swap back.
    await page.evaluate(async () => {
        const actions = window.brSession.actions
        const build = actions.findIndex((action) => action.type === 'BuildTrack')
        const bought = actions.findIndex((action) => action.type === 'PurchaseInterest')
        await window.brSession.history.replayRange(build, bought, { holdMs: 100 })
    })
    await settle(page)
    await expect.poll(() => session(page, (current) => current.isViewingHistory)).toBe(false)
    const log = await motionLog(page)
    const cubes = log.filter((line) => line.startsWith('cube|'))
    const dropped = log.findIndex((line) => /^cube\|.*translate\(0px, -20px\)/.test(line))
    const landed = log.findIndex((line) => /^cube\|.*translate\(0px, 0px\); opacity: 1/.test(line))
    const counted = log.findIndex((line) =>
        new RegExp(`^figure\\|${builder}\\|Income\\|.*\\|ahead$`).test(line)
    )
    const ticked = log.findIndex((line) =>
        new RegExp(`^figure\\|${buyer}\\|Loans\\|.*\\|ahead$`).test(line)
    )
    // The first style written is a cube's drop, from above.
    expect(cubes[0]).toMatch(/translate\(0px, -20px\)/)
    expect(landed).toBeGreaterThan(dropped)
    // The builder's income counts in the build's step, after its cubes have landed; the buyer's
    // loans tick in the purchase's later step.
    expect(counted).toBeGreaterThan(landed)
    expect(ticked).toBeGreaterThan(counted)
    // Neither silent swap popped a cube.
    expect(log.some((line) => line.includes('scale('))).toBe(false)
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
