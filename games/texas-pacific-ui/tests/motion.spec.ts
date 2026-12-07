import { expect, test, type Page } from '@playwright/test'
import {
    actionArea,
    button,
    failOnPageErrors,
    map,
    openScenario,
    press,
    session,
    table
} from './table.js'

failOnPageErrors()

// Every inline style written from now on on a cube, a Ranch marker, the drawn certificate or a
// flyer, as "kind|style", and every flyer drawn.
async function recordMotion(page: Page) {
    await page.evaluate(() => {
        const log: string[] = []
        Reflect.set(window, 'tpMotionLog', log)
        const root = document.querySelector('[data-game-ui="texas-pacific"]')
        if (!root) throw Error('No table')
        const kindOf = (target: Element) => {
            if (target.matches('g.cube')) {
                const cube = target.querySelector('rect')
                return `cube ${cube?.getAttribute('data-cube')}@${cube?.getAttribute('data-hex')}`
            }
            if (target.matches('g.marker'))
                return `marker@${target.getAttribute('data-ranch-marker')}`
            if (target.matches('.lift')) return 'certificate'
            if (target.classList.contains('flyer'))
                return `flyer ${target.getAttribute('data-kind')}`
            return undefined
        }
        new MutationObserver((records) => {
            for (const record of records) {
                const target = record.target
                if (!(target instanceof Element)) continue
                const kind = kindOf(target)
                if (kind) log.push(`${kind}|${target.getAttribute('style') ?? ''}`)
            }
        }).observe(root, { subtree: true, attributes: true, attributeFilter: ['style'] })
        new MutationObserver((records) => {
            for (const record of records) {
                for (const node of record.addedNodes) {
                    if (node instanceof Element && node.classList.contains('flyer')) {
                        log.push(
                            `drawn ${node.getAttribute('data-kind')} ${node.textContent ?? ''}`
                        )
                    }
                }
            }
        }).observe(document.body, { subtree: true, childList: true })
    })
}

async function motionLog(page: Page): Promise<string[]> {
    return page.evaluate(() => {
        const log = Reflect.get(window, 'tpMotionLog')
        return Array.isArray(log) ? log.map(String) : []
    })
}

// Nothing is left moving or written once the table is at rest.
async function expectAtRest(page: Page) {
    await expect(page.locator('.motion-layer .flyer')).toHaveCount(0)
    const written = await table(page)
        .locator('g.cube[style], g.marker[style], .lift[style]')
        .evaluateAll((pieces) => pieces.filter((piece) => piece.getAttribute('style')).length)
    expect(written).toBe(0)
}

async function buildFirstPick(page: Page): Promise<string> {
    const hexId = await session(page, (s) => s.buildTargets[0]?.hexId ?? '')
    expect(hexId).not.toBe('')
    await press(page, map(page).locator(`g.pick[data-hex="${hexId}"]`))
    return hexId
}

test('a built cube drops into its hex through the state-change animator, and the card’s Track counts down', async ({
    page
}) => {
    await openScenario(page, 'Track build')
    const railroadId = await session(page, (s) => s.gameState.trackDecision?.railroadId ?? '')
    await recordMotion(page)
    const hexId = await buildFirstPick(page)
    const log = await motionLog(page)
    const cube = `cube ${railroadId}@${hexId}|`
    // The cube is drawn above its hex and unseen, then lands.
    expect(log).toContainEqual(`${cube}transform: translate(0px, -30px); opacity: 0;`)
    expect(log).toContainEqual(`${cube}transform: translate(0px, 0px); opacity: 1;`)
    await expectAtRest(page)
    expect(await session(page, (s) => s.gameState.trackDecision?.built)).toContain(hexId)
})

test('with reduced motion every change is instant: nothing is drawn ahead or moved', async ({
    page
}) => {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await openScenario(page, 'Track build')
    await recordMotion(page)
    const hexId = await buildFirstPick(page)
    expect(await motionLog(page)).toEqual([])
    expect(await session(page, (s) => s.gameState.trackDecision?.built)).toContain(hexId)
    await expectAtRest(page)
})

test('a sixth Ranch marker taken lifts off its hex, and the T&P’s cube drops on Dallas', async ({
    page
}) => {
    await openScenario(page, 'Ranch five taken')
    await press(page, actionArea(page).getByRole('button', { name: /^Ranch, \d of \d$/ }))
    const hexId = await session(page, (s) => s.ranchTargets[0] ?? '')
    expect(hexId).not.toBe('')
    await recordMotion(page)
    await press(page, map(page).locator(`g.pick[data-hex="${hexId}"]`))
    const log = await motionLog(page)
    expect(log).toContainEqual(`marker@${hexId}|transform: translate(0px, -28px); opacity: 0;`)
    expect(log).toContainEqual('cube TP@dallas|transform: translate(0px, -30px); opacity: 0;')
    expect(log).toContainEqual('cube TP@dallas|transform: translate(0px, 0px); opacity: 1;')
    await expectAtRest(page)
    expect(
        await session(
            page,
            (s) => s.gameState.railroads.find((railroad) => String(railroad.id) === 'TP')?.track
        )
    ).toEqual(['dallas'])
})

test('a won share’s certificate moves to its buyer’s card, shrinking as it goes', async ({
    page
}, testInfo) => {
    test.skip(testInfo.project.name !== 'desktop', 'The certificate is drawn on a desktop only')
    await openScenario(page, 'Initial auction')
    const railroadId = await session(page, (s) => s.gameState.shareAuction?.railroadId)
    await recordMotion(page)
    // Every seat still to bid passes, so the high bidder wins.
    while ((await session(page, (s) => s.gameState.shareAuction?.railroadId)) === railroadId) {
        await press(page, button(page, 'Pass'))
    }
    // Each frame writes the certificate's move; the new state then takes it back.
    const moves = (await motionLog(page)).filter((line) => line.startsWith('certificate|'))
    const frames = moves.filter((line) => line.includes('transform'))
    expect(frames.length).toBeGreaterThan(2)
    expect(frames[0]).toContain('translate(0px, 0px) scale(1); opacity: 1;')
    const last = frames.at(-1) ?? ''
    expect(last).toMatch(/translate\(-?\d+(\.\d+)?px, -?\d+(\.\d+)?px\) scale\(0\.3\); opacity: 0;/)
    expect(last).not.toContain('translate(0px, 0px)')
    expect(moves.at(-1)).toBe('certificate|')
    await expectAtRest(page)
})

test('Go West sends each holder’s payout from the railroad’s card to their cash', async ({
    page
}, testInfo) => {
    test.skip(testInfo.project.name !== 'desktop', 'Both ends show on a desktop')
    await openScenario(page, 'Go west offered')
    await recordMotion(page)
    await press(page, actionArea(page).getByRole('button', { name: /^Go West · \$\d+ a share$/ }))
    const log = await motionLog(page)
    const drawn = log.filter((line) => line.startsWith('drawn figure'))
    expect(drawn.length).toBeGreaterThan(0)
    for (const line of drawn) expect(line).toMatch(/^drawn figure \+\$\d+$/)
    expect(log.filter((line) => line.startsWith('flyer figure|')).length).toBeGreaterThan(2)
    await expectAtRest(page)
})
