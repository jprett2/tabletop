<script lang="ts">
    import { BOARD_HEIGHT, BOARD_WIDTH } from '$lib/utils/boardGeometry.js'
    import HexLayer from './board/HexLayer.svelte'
</script>

<!-- One surface: every layer is a group of this one SVG, drawn at the size it is shown. -->
<svg
    class="board"
    width={BOARD_WIDTH}
    height={BOARD_HEIGHT}
    viewBox="0 0 {BOARD_WIDTH} {BOARD_HEIGHT}"
    role="group"
    aria-label="Map"
>
    <HexLayer />
</svg>

<style>
    .board {
        display: block;
        overflow: visible;
        user-select: none;
        -webkit-touch-callout: none;
    }
</style>
