import { expect, test, type Page } from '@playwright/test'
import {
    actionArea,
    createGame,
    expectNoSidewaysScroll,
    failOnPageErrors,
    openScenario,
    table
} from './table.js'

failOnPageErrors()

function frame(page: Page) {
    return table(page).locator('.board-frame')
}

// The platform's own layout variables as the title reads them, in px.
function layoutVariables(page: Page) {
    return frame(page).evaluate((element) => {
        const px = (name: string) => {
            const probe = document.createElement('div')
            probe.style.height = `var(${name}, 0px)`
            element.append(probe)
            const height = probe.getBoundingClientRect().height
            probe.remove()
            return height
        }
        return {
            shell: px('--app-shell-height'),
            topPadding: px('--table-top-padding'),
            chrome: px('--sn-phone-chrome'),
            floor: px('--sn-phone-map-floor'),
            height: element.getBoundingClientRect().height,
            viewport: window.innerHeight
        }
    })
}

test.describe('the phone layout', () => {
    test.skip(({ isMobile }) => !isMobile, 'phone only')

    test('gives the map a fixed height computed from the platform’s layout variables', async ({
        page
    }) => {
        await openScenario(page, 'Opening turn')
        const before = await layoutVariables(page)
        expect(before.shell).toBeGreaterThan(0)
        expect(before.height).toBeCloseTo(
            Math.max(
                before.floor,
                before.viewport - before.shell - before.topPadding - before.chrome
            ),
            0
        )
        // A taller platform bar takes its height from the map, and nothing else decides it.
        await page.evaluate(() => {
            const root = document.documentElement
            const banner = getComputedStyle(root).getPropertyValue('--app-banner-height')
            root.style.setProperty('--app-banner-height', `calc(${banner || '0px'} + 40px)`)
        })
        await expect
            .poll(async () => (await layoutVariables(page)).height)
            .toBeCloseTo(before.height - 40, 0)
    })

    test('opens on the action box and the map, with the status line and My shares below it', async ({
        page
    }) => {
        await openScenario(page, 'Empty box')
        await expect(actionArea(page)).toBeInViewport({ ratio: 1 })
        await expect(frame(page)).toBeInViewport()
        const order = await Promise.all(
            [
                actionArea(page),
                frame(page),
                table(page).getByRole('region', { name: 'Status' }),
                table(page).getByRole('region', { name: 'My shares' })
            ].map(async (part) => (await part.boundingBox())?.y ?? -1)
        )
        expect(order).toEqual(order.toSorted((a, b) => a - b))
        await expect(
            table(page).locator('.game-column').getByRole('region', { name: 'Railroads' })
        ).toHaveCount(0)
        await expectNoSidewaysScroll(page)
    })

    for (const scenario of ['Shared hex build', 'Sealed suburb']) {
        test(`draws every ring at least 37 px across on a pick: ${scenario}`, async ({ page }) => {
            await openScenario(page, scenario)
            const rings = table(page)
                .getByRole('group', { name: 'Map', exact: true })
                .getByRole('button')
            await expect(rings.first()).toBeVisible()
            await expect
                .poll(() =>
                    rings.evaluateAll((all) =>
                        Math.min(...all.map((ring) => ring.getBoundingClientRect().width))
                    )
                )
                .toBeGreaterThanOrEqual(37)
        })
    }
})

const LONG = 'Bartholomewsmith'

test.describe('six seats and a long name', () => {
    for (const width of [375, 390]) {
        test(`keep every name on one line at ${width} px, the whole name in its accessible name`, async ({
            page,
            isMobile
        }) => {
            test.skip(!isMobile, 'phone widths')
            await page.setViewportSize({ width, height: 844 })
            await createGame(page, ['Dana', LONG, 'Ann', 'Tovah', 'Imre', 'Bea'])
            expect(LONG).toHaveLength(16)
            await expectNoSidewaysScroll(page)
            // The status chips: an initial each, the whole name as the accessible name.
            const status = table(page).getByRole('region', { name: 'Status' })
            await expect(status.getByRole('img', { name: LONG })).toHaveText('B')
            const chips = await status
                .getByRole('img')
                .evaluateAll((all) =>
                    all.map((chip) => Math.round(chip.getBoundingClientRect().top))
                )
            expect(chips.length).toBe(7)
            // The player card: one line, cut with an ellipsis if it must be, named in full.
            const card = table(page).getByRole('region', { name: LONG, exact: true })
            const name = card.locator('.name')
            await expect(name).toHaveText(LONG)
            const box = await name.evaluate((element) => ({
                lines: Math.round(
                    element.getBoundingClientRect().height /
                        parseFloat(getComputedStyle(element).lineHeight || '20')
                ),
                overflow: getComputedStyle(element).textOverflow,
                wrap: getComputedStyle(element).whiteSpace
            }))
            expect(box).toEqual({ lines: 1, overflow: 'ellipsis', wrap: 'nowrap' })
            await expect(card.getByText('Holdings hidden', { exact: true })).toBeVisible()
            await expect(card).toContainText('Shares')
        })
    }
})

// The contrast of two "rgb(…)" colours, as WCAG measures it.
function contrast(page: Page, fore: string, back: string) {
    return page.evaluate(
        ([a, b]) => {
            const luminance = (colour: string) => {
                const [r = 0, g = 0, bl = 0] = (colour.match(/\d+(\.\d+)?/g) ?? []).map(Number)
                const channel = (value: number) => {
                    const c = value / 255
                    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
                }
                return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(bl)
            }
            const [light, dark] = [luminance(a), luminance(b)].toSorted((x, y) => y - x)
            return ((light ?? 0) + 0.05) / ((dark ?? 0) + 0.05)
        },
        [fore, back]
    )
}

test.describe('the Chat tab', () => {
    test('reads at 4.5:1 or more: message, composer, time and system text on the panel and the hover tint', async ({
        page,
        isMobile
    }) => {
        await createGame(page)
        if (isMobile) {
            await page.evaluate(() =>
                document.querySelector('.table-scroller')?.scrollTo({ left: 0 })
            )
        }
        await table(page).getByRole('tab', { name: 'Chat' }).click()
        const composer = table(page).getByRole('textbox').last()
        await composer.fill('Good luck all')
        await composer.press('Enter')
        const message = table(page).getByText('Good luck all', { exact: true })
        await expect(message).toBeVisible()
        const colours = await message.evaluate((element) => {
            const time = element.parentElement?.querySelector('p')
            const root = element.closest('[data-game-ui="sncf"]')
            const token = (name: string) => {
                const probe = document.createElement('span')
                probe.style.color = `var(${name})`
                root?.append(probe)
                const colour = getComputedStyle(probe).color
                probe.remove()
                return colour
            }
            return {
                message: getComputedStyle(element).color,
                time: time ? getComputedStyle(time).color : '',
                panel: token('--sn-panel'),
                hover: token('--sn-hover-tint')
            }
        })
        const composerColour = await composer.evaluate((element) => getComputedStyle(element).color)
        // System and withdrawn messages take the time's colour.
        for (const fore of [colours.message, colours.time, composerColour]) {
            for (const back of [colours.panel, colours.hover]) {
                expect(await contrast(page, fore, back)).toBeGreaterThanOrEqual(4.5)
            }
        }
    })
})
