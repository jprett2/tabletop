/**
 * Renders the catalogue cover, src/lib/images/cover.webp, in the style of the other cube rails
 * titles here (Preußische Ostbahn, South African Railroads, Ride the Rails, Wabash Cannonball): a
 * cream title band with the name in a bold serif on two lines and a muted line under it, a navy
 * rule, and below it the table's own map.
 *
 * The map is the one the table draws: the script opens the harness's "Last turn" scenario, where
 * all six railroads have cubes on the board, hides the zoom controls, and photographs the middle of
 * the map at four times its size. The table itself sets no serif, so the title borrows Prairie
 * Railroads' Alegreya Bold and Libre Baskerville files (both OFL); nothing here is bundled, and no
 * runtime code imports this script.
 *
 * Prerequisites: Playwright's Chromium is installed (pnpm exec playwright install chromium), the
 * logic package is built, and the harness is running on the port the Playwright specs use:
 *     cd games/sncf-ui && pnpm dev --port 4269
 *
 * Run, from the repository root (HARNESS overrides the harness's address):
 *     node games/sncf-ui/scripts/render-cover.mjs
 */
import { chromium } from '@playwright/test'
import { readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const packageRoot = new URL('../', import.meta.url)
const coverFile = fileURLToPath(new URL('src/lib/images/cover.webp', packageRoot))
const font = (file) => [
    ...readFileSync(new URL(`../prairie-railroads-ui/src/lib/fonts/${file}`, packageRoot))
]

const Harness = process.env.HARNESS ?? 'http://localhost:4269/'
const ScenarioName = 'Last turn'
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

// The map is photographed in a 1600 × 1000 window: the largest square about the hex field's centre
// that the hexes cover wholly, so no notch of the ragged hex edge lets the panel's ground show,
// less CropMargin CSS pixels on each side so no edge pixel blends with it.
const Window = { width: 1600, height: 1000 }
const CropMargin = 1
const PhotoScale = 4

// The square, in page pixels, measured in the page from the hex polygons themselves. A side is
// accepted when every point of a fine walk round its edge and a coarser grid over its inside (which
// would find a missing hex) lies in some hex.
function coveredSquare(margin) {
    const hexes = [...document.querySelectorAll('svg[aria-label="Map"] g.hexes polygon')]
    if (hexes.length === 0) throw new Error('the map draws no hexes')
    const shapes = hexes.map((hex) => {
        const toPage = hex.getScreenCTM()
        return [...hex.points].map((point) => {
            const onPage = new DOMPoint(point.x, point.y).matrixTransform(toPage)
            return { x: onPage.x, y: onPage.y }
        })
    })
    // Shared edges lie exactly between two hexes; this much slack keeps a point on one in both.
    const slack = 0.01
    const inShape = (shape, x, y) => {
        let inside = false
        for (let i = 0, j = shape.length - 1; i < shape.length; j = i++) {
            const a = shape[i]
            const b = shape[j]
            if (a.y > y !== b.y > y && x < ((b.x - a.x) * (y - a.y)) / (b.y - a.y) + a.x) {
                inside = !inside
            }
        }
        if (inside) return true
        return shape.some((a, i) => {
            const b = shape[(i + 1) % shape.length]
            const dx = b.x - a.x
            const dy = b.y - a.y
            const t = Math.max(
                0,
                Math.min(1, ((x - a.x) * dx + (y - a.y) * dy) / (dx * dx + dy * dy))
            )
            return Math.hypot(a.x + t * dx - x, a.y + t * dy - y) <= slack
        })
    }
    const covered = (x, y) => shapes.some((shape) => inShape(shape, x, y))

    const field = document.querySelector('svg[aria-label="Map"] g.hexes').getBoundingClientRect()
    const cx = field.x + field.width / 2
    const cy = field.y + field.height / 2
    const fits = (side) => {
        const half = side / 2
        const left = cx - half
        const top = cy - half
        const edgeSteps = Math.ceil(side)
        for (let step = 0; step <= edgeSteps; step++) {
            const along = (side * step) / edgeSteps
            const edge = [
                [left + along, top],
                [left + along, top + side],
                [left, top + along],
                [left + side, top + along]
            ]
            if (!edge.every(([x, y]) => covered(x, y))) return false
        }
        const gridSteps = Math.ceil(side / 4)
        for (let i = 1; i < gridSteps; i++) {
            for (let j = 1; j < gridSteps; j++) {
                if (!covered(left + (side * i) / gridSteps, top + (side * j) / gridSteps)) {
                    return false
                }
            }
        }
        return true
    }
    let low = 0
    let high = Math.min(field.width, field.height)
    while (high - low > 0.25) {
        const side = (low + high) / 2
        if (fits(side)) low = side
        else high = side
    }
    const side = low - 2 * margin
    if (side <= 0) throw new Error('the hexes cover no square about the field’s centre')
    return { x: cx - side / 2, y: cy - side / 2, width: side, height: side }
}

async function photographMap(browser) {
    const tab = await browser.newPage({ viewport: Window, deviceScaleFactor: PhotoScale })
    await tab.goto(Harness, { waitUntil: 'networkidle' })
    await tab.getByRole('button', { name: 'Scenarios' }).click()
    await tab.getByRole('button', { name: ScenarioName, exact: true }).click()
    const map = tab.locator('svg[aria-label="Map"]')
    await map.waitFor()
    // The zoom controls are the only chrome laid over the map.
    await tab
        .getByRole('button', { name: 'Zoom out' })
        .evaluate((button) => button.parentElement?.style.setProperty('display', 'none'))
    await tab.waitForTimeout(1500)
    await tab.evaluate(() => document.fonts.ready)
    await tab.mouse.move(0, 0)
    const clip = await tab.evaluate(coveredSquare, CropMargin)
    const png = await tab.screenshot({ clip })
    await tab.close()
    return png
}

const mapHeight = Height - BandHeight - RuleHeight
const browser = await chromium.launch()
try {
    const map = await photographMap(browser)
    const page = `<!doctype html><html><head><style>
        body { margin: 0; width: ${Width}px; height: ${Height}px; overflow: hidden; background: ${Paper}; }
        .band { height: ${BandHeight}px; display: flex; flex-direction: column; align-items: center;
            justify-content: center; text-align: center; color: ${Ink}; }
        .title { font-family: 'Cover Alegreya'; font-weight: 700; font-size: 52px; line-height: 1; }
        .subtitle { margin-top: 16px; font-family: 'Cover Baskerville'; font-size: 16px; color: ${MutedInk}; }
        .rule { height: ${RuleHeight}px; background: ${Rule}; }
        .map { width: ${Width}px; height: ${mapHeight}px; background: center / cover no-repeat; }
    </style></head><body>
        <div class="band"><div class="title">SNCF<br>France &amp; Germany</div>
            <div class="subtitle">Six railroads · two maps</div></div>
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
