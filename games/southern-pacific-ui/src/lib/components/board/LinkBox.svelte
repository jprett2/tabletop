<script lang="ts">
    import type { RailroadId } from '@tabletop/southern-pacific'
    import { BOX_SIZE, CUBE_SIZE, linkMidpoint } from '$lib/utils/boardLayout.js'
    import { RAILROAD_STYLE } from '$lib/utils/railroadStyle.js'

    let { linkId, owner }: { linkId: string; owner: RailroadId | undefined } = $props()

    const middle = $derived(linkMidpoint(linkId))
    const size = $derived(owner ? CUBE_SIZE : BOX_SIZE)
</script>

<!-- The link's box at its middle: empty and white while free, its railroad's cube once owned. -->
<rect
    x={middle.x - size / 2}
    y={middle.y - size / 2}
    width={size}
    height={size}
    rx="2"
    fill={owner ? RAILROAD_STYLE[owner].fill : 'var(--sp-box)'}
    stroke={owner ? 'var(--sp-cube-edge)' : 'var(--sp-box-edge)'}
    stroke-width={owner ? 1.3 : 1.2}
></rect>
