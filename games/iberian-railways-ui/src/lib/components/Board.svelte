<script lang="ts">
    import { visualClientRect } from '@tabletop/frontend-components'
    import { BOARD_KEY } from '$lib/animators/motion.svelte.js'
    import { getGameSession } from '$lib/model/sessionContext.svelte.js'
    import { BOARD_HEIGHT, BOARD_WIDTH, type BoardRect } from '$lib/utils/boardGeometry.js'
    import BarLayer from './board/BarLayer.svelte'
    import CityMark from './board/CityMark.svelte'
    import DimLayer from './board/DimLayer.svelte'
    import GroundLayer from './board/GroundLayer.svelte'
    import HexLayer from './board/HexLayer.svelte'
    import PickMarks from './board/PickMarks.svelte'
    import PickTargets from './board/PickTargets.svelte'
    import TrackLayer from './board/TrackLayer.svelte'

    // The part of the surface the frame can show at its smallest zoom.
    let { reach }: { reach: BoardRect | undefined } = $props()

    const gameSession = getGameSession()
</script>

<!-- One surface: every layer is a group of this one SVG, drawn at the size it is shown. The
     hexes never wait on the ground: both looks draw them in the same layer. Cubes sit over the
     dim, rings over cubes, the name bars over everything drawn, and the hexes' press targets on
     top. -->
<svg
    class="board"
    width={BOARD_WIDTH}
    height={BOARD_HEIGHT}
    viewBox="0 0 {BOARD_WIDTH} {BOARD_HEIGHT}"
    role="group"
    aria-label="Map"
    tabindex="-1"
    data-map
    data-look={gameSession.boardLook}
    {@attach gameSession.motion.target(BOARD_KEY, visualClientRect)}
>
    <GroundLayer {reach} />
    <HexLayer />
    <DimLayer />
    <TrackLayer />
    <PickMarks />
    <BarLayer />
    <CityMark />
    <PickTargets />
</svg>

<style>
    /* The map takes focus only from script, once no pick is left in reach; it draws no focus
       ring round the board. */
    .board {
        display: block;
        overflow: visible;
        outline: none;
        user-select: none;
        -webkit-touch-callout: none;
    }
</style>
