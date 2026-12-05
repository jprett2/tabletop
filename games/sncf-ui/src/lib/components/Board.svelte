<script lang="ts">
    import { getGameSession } from '$lib/model/sessionContext.svelte.js'
    import HeavyLines from './board/HeavyLines.svelte'
    import HexLayer from './board/HexLayer.svelte'
    import PickLayer from './board/PickLayer.svelte'
    import TrackLayer from './board/TrackLayer.svelte'

    const gameSession = getGameSession()

    const layout = $derived(gameSession.layout)
</script>

<!-- One surface: every layer is a group of this one SVG, drawn at the size it is shown, from the map
     the state names. -->
<svg
    class="board"
    width={layout.width}
    height={layout.height}
    viewBox="0 0 {layout.width} {layout.height}"
    role="group"
    aria-label="Map"
>
    <HexLayer />
    <HeavyLines />
    <TrackLayer />
    <PickLayer />
</svg>

<style>
    .board {
        display: block;
        overflow: visible;
        user-select: none;
        -webkit-touch-callout: none;
    }
</style>
