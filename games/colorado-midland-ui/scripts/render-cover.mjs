/**
 * Renders the catalog cover, src/lib/images/cover.webp, in the style of the other cube rails titles
 * here (Preußische Ostbahn, South African Railroads, Ride the Rails, Wabash Cannonball): a cream
 * title band with the name in a bold serif and a line under it, a navy rule, and below it the board
 * itself.
 *
 * The board is the table's own: the script opens the harness's "Game end sixty vp" scenario, where
 * four railroads have built out from Denver and through the mining districts, and photographs the
 * north-east of the map, from Georgetown, Leadville and Aspen to Denver, Colorado Springs and
 * Pueblo. The window is large enough that the map's fitted view draws its names. The table itself
 * sets no serif, so the title borrows Prairie Railroads' Alegreya Bold and Libre Baskerville files
 * (both OFL); nothing here is bundled.
 *
 * Prerequisites: Playwright's Chromium is installed (pnpm exec playwright install chromium), the
 * logic package is built, and the harness is running on the port the Playwright specs use:
 *     cd games/colorado-midland-ui && pnpm dev --port 4267
 *
 * Run, from the repository root (HARNESS overrides the harness's address):
 *     node games/colorado-midland-ui/scripts/render-cover.mjs
 */
import { chromium } from '@playwright/test'
import { readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const packageRoot = new URL('../', import.meta.url)
const coverFile = fileURLToPath(new URL('src/lib/images/cover.webp', packageRoot))
const font = (file) => [
    ...readFileSync(new URL(`../prairie-railroads-ui/src/lib/fonts/${file}`, packageRoot))
]

const Harness = process.env.HARNESS ?? 'http://localhost:4267/'
const ScenarioName = 'Game end sixty vp'
const Width = 482
const Height = 680
const BandHeight = 196
const RuleHeight = 4
const WebpQuality = 0.86
// The other covers' paper, ink and rule.
const Paper = '#F2E8D4'
const Ink = '#2D2714'
const MutedInk = '#6F6450'
const Rule = '#1F3B5D'

const MapHeight = Height - BandHeight - RuleHeight
// The part of the map photographed, in the board's own units (its SVG viewBox): the north-east,
// from Georgetown, Leadville and Aspen east to Denver, Colorado Springs and Pueblo, in the shape of
// the cover's map.
const MapCrop = { x: 473, y: 74, width: 826, height: (826 * MapHeight) / Width }
const PhotoScale = 2

async function photographMap(browser) {
    const tab = await browser.newPage({
        viewport: { width: 2600, height: 2000 },
        deviceScaleFactor: PhotoScale
    })
    await tab.goto(Harness)
    await tab.getByRole('button', { name: 'Scenarios' }).click()
    await tab.getByRole('button', { name: ScenarioName, exact: true }).click()
    const board = tab.locator('svg.board')
    // The names are drawn once the view has settled at a scale they read at.
    await board.locator('text', { hasText: 'Denver' }).first().waitFor()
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
        .title { font-family: 'Cover Alegreya'; font-weight: 700; font-size: 58px; line-height: 1; }
        .subtitle { margin-top: 16px; font-family: 'Cover Baskerville'; font-size: 16px; color: ${MutedInk}; }
        .rule { height: ${RuleHeight}px; background: ${Rule}; }
        .map { width: ${Width}px; height: ${MapHeight}px; background: center / cover no-repeat; }
    </style></head><body>
        <div class="band"><div class="title">Colorado<br>Midland</div>
            <div class="subtitle">Six railroads into the Rockies</div></div>
        <div class="rule"></div>
        <div class="map"></div>
    </body></html>`
    const tab = await browser.newPage({ viewport: { width: Width, height: Height } })
    await tab.setContent(page)
    await tab.evaluate(
        async ({ alegreya, baskerville, photo }) => {
            const faces = [
                new FontFace('Cover Alegreya', new Uint8Array(alegreya), { weight: '700' }),
                new FontFace('Cover Baskerville', new Uint8Array(baskerville))
            ]
            for (const face of faces) document.fonts.add(await face.load())
            const url = URL.createObjectURL(
                new Blob([new Uint8Array(photo)], { type: 'image/png' })
            )
            const map = document.querySelector('.map')
            map.style.backgroundImage = `url(${url})`
            await new Promise((resolve) => {
                const image = new Image()
                image.onload = resolve
                image.src = url
            })
            await document.fonts.ready
        },
        {
            alegreya: font('Alegreya-Bold.woff2'),
            baskerville: font('LibreBaskerville.woff2'),
            photo: [...map]
        }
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
