<script lang="ts">
    import { COAST, GULF_NAME } from '$lib/data/geography.js'
    import { BOARD_HEIGHT, BOARD_WIDTH } from '$lib/utils/boardGeometry.js'
    import type { BoardRect } from '$lib/utils/pickFocus.js'

    // As far past the board as the frame can show (pickFocus.ts's groundReach); until the frame is
    // measured, the board alone.
    let { reach = undefined }: { reach?: BoardRect } = $props()
    const shownReach = $derived(reach ?? { x: 0, y: 0, width: BOARD_WIDTH, height: BOARD_HEIGHT })

    // Three fine water lines off the shore, each further out and thinner.
    const WATER_LINES = [
        { dx: 5, dy: 7, width: 1.1 },
        { dx: 11, dy: 15, width: 0.8 },
        { dx: 18, dy: 24, width: 0.6 }
    ]

    function shore(dx = 0, dy = 0): string {
        return `M${COAST.map(([x, y]) => `${(x + dx).toFixed(1)} ${(y + dy).toFixed(1)}`).join(' L')}`
    }

    const water = `${shore()} L2600 2600 L600 2600 Z`

    // One per board drawn, so a second board (full screen) never clips by the first's id.
    const uid = $props.id()
    const waterClipId = `tp-water-clip-${uid}`
    const reachClipId = `tp-reach-clip-${uid}`
</script>

<!-- Cut to the frame's reach: WebKit keeps a bitmap of all the SVG paints, so ground no view can
     show would still cost a phone its memory. -->
<g class="ground" pointer-events="none" aria-hidden="true" clip-path="url(#{reachClipId})">
    <defs>
        <clipPath id={reachClipId}>
            <rect
                x={shownReach.x}
                y={shownReach.y}
                width={shownReach.width}
                height={shownReach.height}
            ></rect>
        </clipPath>
        <clipPath id={waterClipId}>
            <path d={water}></path>
        </clipPath>
    </defs>
    <rect
        x={shownReach.x}
        y={shownReach.y}
        width={shownReach.width}
        height={shownReach.height}
        fill="var(--tp-ground)"
    ></rect>
    <path d={water} fill="var(--tp-water)"></path>
    <g clip-path="url(#{waterClipId})" fill="none" stroke="var(--tp-water-line)">
        {#each WATER_LINES as line (line.dx)}
            <path d={shore(line.dx, line.dy)} stroke-width={line.width}></path>
        {/each}
    </g>
    <path
        d={shore()}
        fill="none"
        stroke="var(--tp-shore)"
        stroke-width="1.5"
        stroke-linejoin="round"
    ></path>
    <text
        class="gulf"
        x={GULF_NAME.x}
        y={GULF_NAME.y}
        text-anchor="middle"
        font-size={GULF_NAME.fontSize}
        fill="var(--tp-gulf-ink)">{GULF_NAME.text}</text
    >
</g>

<style>
    .gulf {
        font-family: Georgia, 'Times New Roman', serif;
        font-style: italic;
        letter-spacing: 1px;
    }
</style>
