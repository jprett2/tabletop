<script lang="ts">
    import { colourOf, type HexId, type RailroadId } from '@tabletop/gulf-mobile-ohio'
    import { cubeKey } from '$lib/animators/motion.svelte.js'
    import { getGameSession } from '$lib/model/sessionContext.svelte.js'
    import { hexPoints } from '$lib/utils/boardGeometry.js'
    import { CUBE_EDGE, CUBE_RX, cityCubeBoxes, ruralCubeBox } from '$lib/utils/hexLayout.js'
    import { COLOUR_STYLE } from '$lib/utils/style.js'

    // The hex whose railroads the tag names: one hovered, or held in a long press.
    let { shown = $bindable() }: { shown: HexId | undefined } = $props()

    const gameSession = getGameSession()

    const board = $derived(gameSession.board)
    const geometry = $derived(gameSession.geometry)

    // Each hex's railroads, a cube each: one centred in a rural hex, a city's in rows; while a
    // change plays, the track of its step, so a placed cube is drawn before it drops.
    const hexes = $derived(
        Object.entries(gameSession.motion.track(gameSession.gameState.track)).flatMap(
            ([hexId, railroadIds]) =>
                board.hasHex(hexId) && railroadIds && railroadIds.length > 0
                    ? [{ hexId, railroadIds: [...railroadIds] }]
                    : []
        )
    )

    function cubesOf(hexId: HexId, railroadIds: RailroadId[]) {
        const hex = board.hex(hexId)
        const boxes =
            hex.kind === 'city'
                ? cityCubeBoxes(railroadIds.length, { twoVp: board.city(hex.cityId).twoVp })
                : [ruralCubeBox()]
        return railroadIds.slice(0, boxes.length).map((railroadId, index) => ({
            railroadId,
            box: boxes[index],
            fill: COLOUR_STYLE[colourOf(gameSession.gameState.railroads, railroadId)].fill
        }))
    }

    // A long press (450 to 500 ms) shows the tag on a touch screen; it never picks.
    const LONG_PRESS_MS = 480
    let pressTimer: ReturnType<typeof setTimeout> | undefined

    function endPress() {
        clearTimeout(pressTimer)
        pressTimer = undefined
    }

    // A press of any kind hides the tag: a mouse drag starting, or a touch before its long press.
    function onPointerDown(event: PointerEvent, hexId: HexId) {
        endPress()
        shown = undefined
        if (event.pointerType === 'mouse') return
        pressTimer = setTimeout(() => {
            shown = hexId
            pressTimer = undefined
        }, LONG_PRESS_MS)
    }

    function onPointerEnter(event: PointerEvent, hexId: HexId) {
        if (event.pointerType === 'mouse') shown = hexId
    }

    function onPointerLeave(event: PointerEvent, hexId: HexId) {
        endPress()
        if (event.pointerType === 'mouse' && shown === hexId) shown = undefined
    }
</script>

<g class="track" aria-hidden="true">
    {#each hexes as { hexId, railroadIds } (hexId)}
        {@const center = geometry.center(hexId)}
        <g
            class="hex-cubes"
            role="presentation"
            data-cubes={hexId}
            onpointerenter={(event) => onPointerEnter(event, hexId)}
            onpointerleave={(event) => onPointerLeave(event, hexId)}
            onpointerdown={(event) => onPointerDown(event, hexId)}
            onpointerup={endPress}
            onpointercancel={endPress}
        >
            <polygon points={hexPoints(center)} fill="none" pointer-events="all"></polygon>
            {#each cubesOf(hexId, railroadIds) as cube (cube.railroadId)}
                <g
                    class="cube"
                    {@attach gameSession.motion.target(cubeKey(hexId, cube.railroadId))}
                >
                    <rect
                        x={center.x + cube.box.x}
                        y={center.y + cube.box.y}
                        width={cube.box.size}
                        height={cube.box.size}
                        rx={CUBE_RX}
                        fill={cube.fill}
                        stroke="var(--gmo-ink)"
                        stroke-width={CUBE_EDGE}
                        data-railroad={cube.railroadId}
                    ></rect>
                </g>
            {/each}
        </g>
    {/each}
</g>

<style>
    /* A cube moves and scales about its own centre. */
    .cube {
        transform-box: fill-box;
        transform-origin: center;
    }
</style>
