/**
 * Renders the catalogue cover, src/lib/images/cover.webp, in the style of the other cube rails
 * titles here (Preußische Ostbahn, South African Railroads, Ride the Rails, Wabash Cannonball): a
 * cream title band with the name in a large dark serif on two lines and one line under it, a thin
 * dark rule, and below it the board itself.
 *
 * The board is the table's own: the script opens the harness's "Game end" scenario, where four
 * railways have built across the Balkans, switches the board to the given look and photographs the
 * part of the map the crop names, cubes, links, names and all, drawn at its own scale. The title's
 * serif is its own sea-name stack (Georgia), so the script reads no file outside this package and
 * nothing here is bundled.
 *
 * Prerequisites: Playwright's Chromium is installed (pnpm exec playwright install chromium), the
 * logic package is built, and the harness is running:
 *     cd games/balkan-railways-ui && pnpm dev
 *
 * Run, from the repository root (HARNESS overrides the harness's address, LOOK the board look):
 *     node games/balkan-railways-ui/scripts/render-cover.mjs
 */
import { chromium } from '@playwright/test'
import { writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const coverFile = fileURLToPath(new URL('../src/lib/images/cover.webp', import.meta.url))

const Harness = process.env.HARNESS ?? 'http://localhost:4274/'
const Look = process.env.LOOK ?? 'atlas'
const ScenarioName = 'Game end'
const Width = 482
const Height = 680
const BandHeight = 196
const RuleHeight = 3
const WebpQuality = 0.86
// The other covers' paper and ink; the rule in the table's own ink.
const Paper = '#F2E8D4'
const Ink = '#2D2714'
const MutedInk = '#6F6450'
const Rule = '#1F2A36'
const Serif = "Georgia, 'Times New Roman', serif"

const MapHeight = Height - BandHeight - RuleHeight
// The part of the map photographed, in the board's own units (its SVG viewBox): the south-east,
// from Craiova, Sofiya and Plovdiv to Burgas, the Black Sea and Istanbul, in the shape of the
// cover's map, its foot at the board's.
const MapCrop = { x: 680, y: 274, width: 470, height: (470 * MapHeight) / Width }
const PhotoScale = 3

async function photographMap(browser) {
    const tab = await browser.newPage({
        viewport: { width: 1800, height: 1200 },
        deviceScaleFactor: PhotoScale
    })
    await tab.goto(Harness)
    await tab.getByRole('button', { name: 'Scenarios' }).click()
    await tab.getByRole('button', { name: ScenarioName, exact: true }).click()
    const board = tab.locator('svg.board').first()
    await board.locator('text.name').first().waitFor()
    if (Look !== 'classic') {
        await tab.locator('[data-board-look-button]').first().click()
        await tab.locator(`[aria-label="Board look: ${Look}"]`).first().waitFor()
    }
    await tab.waitForTimeout(1500)
    await tab.evaluate(() => document.fonts.ready)
    await tab.mouse.move(0, 0)
    const box = await board.boundingBox()
    const viewBox = (await board.getAttribute('viewBox')).split(' ').map(Number)
    const scale = box.width / viewBox[2]
    const png = await tab.screenshot({
        clip: {
            x: box.x + MapCrop.x * scale,
            y: box.y + MapCrop.y * scale,
            width: MapCrop.width * scale,
            height: MapCrop.height * scale
        }
    })
    await tab.close()
    return png
}

const browser = await chromium.launch()
try {
    const map = await photographMap(browser)
    const page = `<!doctype html><html><head><style>
        body { margin: 0; width: ${Width}px; height: ${Height}px; overflow: hidden; background: ${Paper}; }
        .band { height: ${BandHeight}px; display: flex; flex-direction: column; align-items: center;
            justify-content: center; text-align: center; color: ${Ink}; }
        .title { font-family: ${Serif}; font-weight: 700; font-size: 58px; line-height: 1; }
        .subtitle { margin-top: 16px; font-family: ${Serif}; font-size: 16px; color: ${MutedInk}; }
        .rule { height: ${RuleHeight}px; background: ${Rule}; }
        .map { width: ${Width}px; height: ${MapHeight}px; background: center / cover no-repeat; }
    </style></head><body>
        <div class="band"><div class="title">Balkan<br>Railways</div>
            <div class="subtitle">Trieste to Istanbul</div></div>
        <div class="rule"></div>
        <div class="map"></div>
    </body></html>`
    const tab = await browser.newPage({ viewport: { width: Width, height: Height } })
    await tab.setContent(page)
    await tab.evaluate(
        async (photo) => {
            const url = URL.createObjectURL(
                new Blob([new Uint8Array(photo)], { type: 'image/png' })
            )
            document.querySelector('.map').style.backgroundImage = `url(${url})`
            await new Promise((resolve) => {
                const image = new Image()
                image.onload = resolve
                image.src = url
            })
            await document.fonts.ready
        },
        [...map]
    )
    const png = await tab.screenshot({ clip: { x: 0, y: 0, width: Width, height: Height } })
    const webp = await tab.evaluate(
        async ({ bytes, quality, width, height }) => {
            const bitmap = await createImageBitmap(
                new Blob([new Uint8Array(bytes)], { type: 'image/png' })
            )
            const canvas = new OffscreenCanvas(width, height)
            canvas.getContext('2d').drawImage(bitmap, 0, 0)
            const blob = await canvas.convertToBlob({ type: 'image/webp', quality })
            return [...new Uint8Array(await blob.arrayBuffer())]
        },
        { bytes: [...png], quality: WebpQuality, width: Width, height: Height }
    )
    writeFileSync(coverFile, Uint8Array.from(webp))
    console.log(`Wrote ${coverFile} (${webp.length} bytes)`)
} finally {
    await browser.close()
}
