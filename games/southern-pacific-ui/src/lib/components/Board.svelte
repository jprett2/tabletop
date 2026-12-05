<script lang="ts">
    import { visualClientRect } from '@tabletop/frontend-components'
    import { BOARD_KEY } from '$lib/animators/motion.svelte.js'
    import { getGameSession } from '$lib/model/sessionContext.svelte.js'
    import { BOARD, type Rect } from '$lib/utils/boardLayout.js'
    import CityLayer from './board/CityLayer.svelte'
    import GroundLayer from './board/GroundLayer.svelte'
    import TargetLayer from './board/TargetLayer.svelte'
    import TrackLayer from './board/TrackLayer.svelte'

    // `reach` is as far as the frame can show, where the land and the water stop.
    let { reach = BOARD }: { reach?: Rect } = $props()

    const gameSession = getGameSession()
</script>

<!-- One surface: every layer is a group of this one SVG, drawn from the engine's map data. The
     land and the water paint past its view box into the frame's margins, as far as the frame can
     reach. -->
<svg
    class="board"
    width={BOARD.width}
    height={BOARD.height}
    viewBox="{BOARD.x} {BOARD.y} {BOARD.width} {BOARD.height}"
    role="group"
    aria-label="Map"
    {@attach gameSession.motion.target(BOARD_KEY, visualClientRect)}
>
    <GroundLayer {reach} />
    <TrackLayer />
    <CityLayer />
    <TargetLayer {reach} />
</svg>

<style>
    .board {
        display: block;
        overflow: visible;
        user-select: none;
        -webkit-touch-callout: none;
    }
</style>
