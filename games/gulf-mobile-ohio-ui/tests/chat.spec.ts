import { expect, test, type Locator } from '@playwright/test'
import { failOnPageErrors, openScenario, table } from './table.js'

failOnPageErrors()

// The text's colour against the fill under it and against the hover tint, as contrast ratios.
async function contrasts(target: Locator): Promise<{ fill: number; hover: number }> {
    return target.evaluate((element) => {
        const channels = (colour: string) => {
            const probe = document.createElement('span')
            probe.style.color = colour
            document.body.append(probe)
            const read = getComputedStyle(probe).color
            probe.remove()
            return (read.match(/[\d.]+/g) ?? []).slice(0, 3).map(Number)
        }
        const luminance = (colour: string) => {
            const [r, g, b] = channels(colour).map((value) => {
                const c = value / 255
                return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
            })
            return 0.2126 * r + 0.7152 * g + 0.0722 * b
        }
        const ratio = (a: string, b: string) => {
            const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x)
            return (light + 0.05) / (dark + 0.05)
        }
        let fill = 'rgb(255, 255, 255)'
        for (let node: Element | null = element; node; node = node.parentElement) {
            const background = getComputedStyle(node).backgroundColor
            if (background !== 'rgba(0, 0, 0, 0)' && background !== 'transparent') {
                fill = background
                break
            }
        }
        const root = element.closest('[data-game-ui]') ?? document.documentElement
        const hover = getComputedStyle(root).getPropertyValue('--gmo-hover-tint').trim()
        const text = getComputedStyle(element).color
        return { fill: ratio(text, fill), hover: ratio(text, hover) }
    })
}

// Chat reads on the title's panel: message, time, system and composer text at 4.5:1 or more, on
// the panel and on the hover tint, at 1280 and at 390.
test('reads every chat text at 4.5:1 or more on the panel and the hover tint', async ({ page }) => {
    await openScenario(page, 'Action choice')
    await table(page).getByText('Chat', { exact: true }).first().click()
    const chat = table(page)
    const texts = {
        message: chat.getByText('Ready when you are.').first(),
        // The time of a message: its clock time on desktop, "12 minutes ago" on a phone.
        time: chat.getByText(/^(\d{2}:\d{2}|\d+ minutes ago)$/).first(),
        system: chat.getByText(/Heads up/).first(),
        composer: chat.getByRole('textbox').first()
    }
    for (const [name, target] of Object.entries(texts)) {
        await expect(target, name).toBeVisible()
        const ratios = await contrasts(target)
        expect(ratios.fill, `${name} on the panel`).toBeGreaterThanOrEqual(4.5)
        expect(ratios.hover, `${name} on the hover tint`).toBeGreaterThanOrEqual(4.5)
    }
})
