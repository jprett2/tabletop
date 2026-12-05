import { expect, test, type Page } from '@playwright/test'
import {
    createGame,
    failOnPageErrors,
    openScenario,
    session,
    settle,
    table,
    tokenColour
} from './table.js'

failOnPageErrors()

// The least room between a points figure and "Empty" beside it, in px.
const EMPTY_GAP = 12

function panel(page: Page) {
    return table(page).getByRole('region', { name: 'Railroads' })
}

function strip(page: Page) {
    return table(page).getByRole('region', { name: 'Points' })
}

// The panel's rows as the session holds them, in the words their accessible names use.
async function rowLabels(page: Page) {
    return session(page, (s) =>
        s.railroadRows.map((row) => {
            const name = row.railroadId.replace('railroad.', '')
            const box = row.box === 0 ? 'Empty' : `Box ${row.box}`
            return `${name.charAt(0).toUpperCase()}${name.slice(1)}: Points ${row.points}, ${box}, Map ${row.onMap}`
        })
    )
}

// Each row's edge: gold on the rows the player may build, and on no other.
async function expectGoldOnBuildable(page: Page) {
    const gold = await tokenColour(page, '--sn-gold')
    const labels = await rowLabels(page)
    const buildable = await session(page, (s) => s.railroadRows.map((row) => row.buildable))
    for (const [index, label] of labels.entries()) {
        const row = panel(page).getByLabel(label, { exact: true })
        if (buildable[index]) await expect(row).toHaveCSS('border-color', gold)
        else await expect(row).not.toHaveCSS('border-color', gold)
    }
    return buildable
}

test.describe('the Railroads panel and the points track', () => {
    test('show every railroad’s points, box and track, the buildable ones gold, and follow every action, another seat’s trade included', async ({
        page
    }) => {
        await createGame(page)
        const rows = panel(page).getByRole('listitem')
        await expect(rows).toHaveCount(6)
        for (const label of await rowLabels(page)) {
            await expect(panel(page).getByLabel(label, { exact: true })).toBeAttached()
        }
        const buildable = await session(page, (s) => s.buildChoices.length)
        await expect(panel(page).getByRole('button')).toHaveCount(buildable)
        // At the start every railroad may build, so its row is gold; once a build is chosen none
        // may, and the same rows lose the gold.
        expect(await expectGoldOnBuildable(page)).toContain(true)
        await expect(strip(page).locator('li.cell')).toHaveCount(31)
        await expect(strip(page).locator('.cube')).toHaveCount(6)

        // A build, then the next seat's sale and buy, each changing the figures.
        await page.evaluate(() => window.snSession.chooseBuild(window.snSession.buildChoices[0]))
        await settle(page)
        await expect(panel(page).getByRole('button')).toHaveCount(0)
        expect(await expectGoldOnBuildable(page)).not.toContain(true)
        await page.evaluate(() => window.snSession.buildTrack(window.snSession.legalHexes[0]))
        await settle(page)
        if (await page.evaluate(() => window.snSession.building)) {
            await page.evaluate(() => window.snSession.endBuild())
            await settle(page)
        }
        const sold = await session(page, (s) => s.sellChoices.find((c) => c.sellable)?.railroadId)
        expect(sold).toBeDefined()
        await page.evaluate((id) => window.snSession.sellShare(id), sold ?? 'railroad.red')
        await settle(page)
        await page.evaluate(() => {
            const choice = window.snSession.buyChoices.find((c) => c.one)
            return choice && window.snSession.buyShares(choice.railroadId, 1)
        })
        await settle(page)
        for (const label of await rowLabels(page)) {
            await expect(panel(page).getByLabel(label, { exact: true })).toBeAttached()
        }
    })

    test('put the gold on the buildable rows only, when an empty box leaves some railroads unbuildable', async ({
        page
    }) => {
        await openScenario(page, 'Empty box')
        const buildable = await expectGoldOnBuildable(page)
        expect(buildable).toContain(true)
        expect(buildable).toContain(false)
        await expect(panel(page).getByText('Empty', { exact: true }).first()).toBeAttached()
    })

    test('keeps a clear gap between a railroad’s points and its red "Empty", a one-digit figure included', async ({
        page
    }) => {
        await openScenario(page, 'Empty box')
        // The ink of each figure, measured from its text, not its grid cell.
        const gaps = await panel(page)
            .locator('.row')
            .evaluateAll((rows) =>
                rows.flatMap((row) => {
                    const empty = row.querySelector('.box.empty')
                    const points = row.querySelector('.points')
                    if (!empty?.firstChild || !points?.firstChild) return []
                    const ink = (node: Node) => {
                        const range = document.createRange()
                        range.selectNodeContents(node)
                        return range.getBoundingClientRect()
                    }
                    return [
                        {
                            digits: (points.textContent ?? '').trim().length,
                            gap: ink(empty.firstChild).left - ink(points.firstChild).right
                        }
                    ]
                })
            )
        expect(gaps.length).toBeGreaterThan(0)
        expect(gaps.some((row) => row.digits === 1)).toBe(true)
        for (const { gap } of gaps) expect(gap).toBeGreaterThanOrEqual(EMPTY_GAP)
    })
})

test.describe('on a phone', () => {
    test.skip(({ isMobile }) => !isMobile, 'phone only')

    test('the Railroads panel and the points track sit in the pane a swipe to the end, not in the game column', async ({
        page
    }) => {
        await createGame(page)
        await expect(
            table(page).locator('.game-column').getByRole('region', { name: 'Railroads' })
        ).toHaveCount(0)
        await expect(panel(page)).toHaveCount(1)
        await expect(strip(page)).toHaveCount(1)
        // Only its 5 vw peek shows beside the game column.
        await expect(panel(page)).not.toBeInViewport({ ratio: 0.5 })
        await page.evaluate(() => {
            const scroller = document.querySelector('.table-scroller')
            scroller?.scrollTo({ left: scroller.scrollWidth })
        })
        await expect(panel(page)).toBeInViewport({ ratio: 0.9 })
        await expect(strip(page)).toBeInViewport()
    })
})
