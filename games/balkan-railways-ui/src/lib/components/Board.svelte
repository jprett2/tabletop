<script lang="ts">
    import { visualClientRect } from '@tabletop/frontend-components'
    import { BOARD_KEY } from '$lib/animators/motion.svelte.js'
    import { getGameSession } from '$lib/model/sessionContext.svelte.js'
    import { BOARD_HEIGHT, BOARD_WIDTH, type BoardRect } from '$lib/utils/boardGeometry.js'
    import CityMark from './board/CityMark.svelte'
    import GroundLayer from './board/GroundLayer.svelte'
    import HexLayer from './board/HexLayer.svelte'
    import MarginPanel from './board/MarginPanel.svelte'
    import PickLayer from './board/PickLayer.svelte'
    import RouteLayer from './board/RouteLayer.svelte'
    import RouteTargets from './board/RouteTargets.svelte'
    import TrackLayer from './board/TrackLayer.svelte'

    // The part of the surface the frame can show at its smallest zoom; whether the margin panel
    // is drawn on the map (a phone has it in the right pane); and whether it holds the awards once
    // the game is over (a desktop; a phone lists them in the box).
    let {
        reach,
        marginPanel = true,
        awards = false
    }: { reach: BoardRect | undefined; marginPanel?: boolean; awards?: boolean } = $props()

    const gameSession = getGameSession()
</script>

<!-- One surface: every layer is a group of this one SVG, drawn at the size it is shown. The
     hexes never wait on the ground: both looks draw them in the same layer. -->
<svg
    class="board"
    width={BOARD_WIDTH}
    height={BOARD_HEIGHT}
    viewBox="0 0 {BOARD_WIDTH} {BOARD_HEIGHT}"
    role="group"
    aria-label="Map"
    tabindex="-1"
    data-map
    {@attach gameSession.motion.target(BOARD_KEY, visualClientRect)}
>
    <GroundLayer {reach} />
    <HexLayer />
    <RouteLayer />
    <TrackLayer />
    {#if marginPanel}
        <MarginPanel {awards} />
    {/if}
    <PickLayer />
    <RouteTargets />
    <CityMark />
</svg>

<style>
    /* The map takes focus only from script, once the route picker has no hex left in reach; it
       draws no focus ring round the board. */
    .board {
        display: block;
        overflow: visible;
        outline: none;
        user-select: none;
        -webkit-touch-callout: none;
    }
</style>
