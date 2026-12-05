<script module lang="ts">
    // The railroad popup's reference on the map: the chosen hex's box.
    export const CHOICE_ANCHOR_ID = 'cm-choice-anchor'
</script>

<script lang="ts">
    import { visualClientRect } from '@tabletop/frontend-components'
    import { BOARD_KEY } from '$lib/animators/motion.svelte.js'
    import { getGameSession } from '$lib/model/sessionContext.svelte.js'
    import { BOARD_HEIGHT, BOARD_WIDTH, hexBox } from '$lib/utils/boardGeometry.js'
    import HexLayer from './board/HexLayer.svelte'
    import ImpassableLayer from './board/ImpassableLayer.svelte'
    import PickLayer from './board/PickLayer.svelte'
    import TrackLayer from './board/TrackLayer.svelte'

    // The scale the map's view has settled at, for the names that read only from a size.
    let { viewScale = 1 }: { viewScale?: number } = $props()

    const gameSession = getGameSession()

    const popup = $derived(gameSession.popupRing)
    const anchor = $derived(popup ? hexBox(popup.hexId) : undefined)
</script>

<!-- One surface: every layer is a group of this one SVG, drawn at the size it is shown. -->
<svg
    class="board"
    width={BOARD_WIDTH}
    height={BOARD_HEIGHT}
    viewBox="0 0 {BOARD_WIDTH} {BOARD_HEIGHT}"
    role="group"
    aria-label="Map"
    {@attach gameSession.motion.target(BOARD_KEY, visualClientRect)}
>
    <HexLayer {viewScale} />
    <ImpassableLayer />
    <TrackLayer />
    <PickLayer />
    <!-- The popup's reference: the chosen hex's box, taking no press. -->
    <g id={CHOICE_ANCHOR_ID} aria-hidden="true" pointer-events="none">
        {#if anchor}
            <rect
                x={anchor.x}
                y={anchor.y}
                width={anchor.width}
                height={anchor.height}
                fill="transparent"
            ></rect>
        {/if}
    </g>
</svg>

<style>
    .board {
        display: block;
        overflow: visible;
        user-select: none;
        -webkit-touch-callout: none;
    }
</style>
