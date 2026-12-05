<script lang="ts">
    import type { Point } from '@tabletop/common'
    import type { RailroadId } from '@tabletop/colorado-midland'
    import { CUBE_EDGE, CUBE_HALO, CUBE_RX, type CubeBox } from '$lib/utils/hexLayout.js'
    import { RAILROAD_STYLE } from '$lib/utils/style.js'

    // A railroad cube: its colour with an ink edge, inside a pale halo, so one of the two stands
    // out on every fill.
    let { center, box, railroadId }: { center: Point; box: CubeBox; railroadId: RailroadId } =
        $props()
</script>

<rect
    x={center.x + box.x}
    y={center.y + box.y}
    width={box.size}
    height={box.size}
    rx={CUBE_RX}
    fill="none"
    stroke="var(--cm-halo)"
    stroke-width={CUBE_EDGE + 2 * CUBE_HALO}
></rect>
<rect
    x={center.x + box.x}
    y={center.y + box.y}
    width={box.size}
    height={box.size}
    rx={CUBE_RX}
    fill={RAILROAD_STYLE[railroadId].fill}
    stroke="var(--cm-ink)"
    stroke-width={CUBE_EDGE}
    data-railroad={railroadId}
></rect>
