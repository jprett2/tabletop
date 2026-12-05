<script lang="ts">
    import { coloradoBoard } from '@tabletop/colorado-midland'
    import { sharedSide } from '$lib/utils/boardGeometry.js'

    const board = coloradoBoard()

    // Every printed red side as one path of heavy lines along the side the two hexes share.
    const path = board.impassable
        .map(([a, b]) => {
            const { from, to } = sharedSide(a, b)
            return `M${from.x.toFixed(1)} ${from.y.toFixed(1)}L${to.x.toFixed(1)} ${to.y.toFixed(1)}`
        })
        .join('')
</script>

<path
    class="impassable"
    d={path}
    fill="none"
    stroke="var(--cm-impassable)"
    stroke-width="4"
    stroke-linecap="round"
    aria-hidden="true"
></path>
