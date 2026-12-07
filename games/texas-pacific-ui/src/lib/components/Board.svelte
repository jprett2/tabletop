<script lang="ts">
    import { visualClientRect } from '@tabletop/frontend-components'
    import { BOARD_KEY } from '$lib/animators/motion.svelte.js'
    import { getGameSession } from '$lib/model/sessionContext.svelte.js'
    import { BOARD_HEIGHT, BOARD_WIDTH } from '$lib/utils/boardGeometry.js'
    import type { BoardRect } from '$lib/utils/pickFocus.js'
    import GroundLayer from './board/GroundLayer.svelte'
    import MapLayer from './board/MapLayer.svelte'
    import NameTagLayer from './board/NameTagLayer.svelte'
    import PickLayer from './board/PickLayer.svelte'
    import TrackLayer from './board/TrackLayer.svelte'

    // `reach` is as far as the frame can show, where the ground stops.
    let { reach = undefined }: { reach?: BoardRect } = $props()

    const gameSession = getGameSession()

    // The hexes carrying a cost tag, whose name and cubes move aside for it.
    const tagged = $derived(new Set(gameSession.buildTargets.map((target) => target.hexId)))
</script>

<!-- One surface: every layer is a group of this one SVG. The ground paints past its view box into
     the frame's margins, as far as the frame can reach. -->
<svg
    class="board"
    width={BOARD_WIDTH}
    height={BOARD_HEIGHT}
    viewBox="0 0 {BOARD_WIDTH} {BOARD_HEIGHT}"
    role="group"
    aria-label="Map"
    {@attach gameSession.motion.target(BOARD_KEY, visualClientRect)}
>
    <GroundLayer {reach} />
    <MapLayer {tagged} />
    <TrackLayer {tagged} />
    <PickLayer />
    <NameTagLayer />
</svg>

<style>
    .board {
        display: block;
        overflow: visible;
        user-select: none;
        -webkit-touch-callout: none;
    }
</style>
