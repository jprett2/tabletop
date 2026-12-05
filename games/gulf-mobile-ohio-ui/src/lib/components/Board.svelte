<script lang="ts">
    import { visualClientRect } from '@tabletop/frontend-components'
    import type { HexId } from '@tabletop/gulf-mobile-ohio'
    import { BOARD_KEY } from '$lib/animators/motion.svelte.js'
    import { getGameSession } from '$lib/model/sessionContext.svelte.js'
    import HexLayer from './board/HexLayer.svelte'
    import PickLayer from './board/PickLayer.svelte'
    import RailroadTag from './board/RailroadTag.svelte'
    import TrackLayer from './board/TrackLayer.svelte'

    const gameSession = getGameSession()

    const geometry = $derived(gameSession.geometry)

    // The hex whose railroads the tag names, while hovered or held.
    let tagged: HexId | undefined = $state()
</script>

<!-- One surface: every layer is a group of this one SVG, drawn at the size it is shown. -->
<svg
    class="board"
    width={geometry.width}
    height={geometry.height}
    viewBox="0 0 {geometry.width} {geometry.height}"
    role="group"
    aria-label="Map"
    {@attach gameSession.motion.target(BOARD_KEY, visualClientRect)}
>
    <HexLayer />
    <TrackLayer bind:shown={tagged} />
    <PickLayer />
    <!-- The tag hides while the map shows picks. -->
    <RailroadTag hexId={gameSession.picks.length > 0 ? undefined : tagged} />
</svg>

<style>
    .board {
        display: block;
        overflow: visible;
        user-select: none;
        -webkit-touch-callout: none;
    }
</style>
