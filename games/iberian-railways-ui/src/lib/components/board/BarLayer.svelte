<script lang="ts">
    import { IBERIAN_MAP } from '@tabletop/iberian-railways'
    import { hexCenter } from '$lib/utils/boardGeometry.js'
    import { BAR, NAME, nameSqueezed, nameWidth } from '$lib/utils/hexLayout.js'
    import { BAR_FILL, BAR_INK, isBarKind } from '$lib/utils/hexStyle.js'

    // Every urban hex's bar in its kind's colour, with the place name on it at all times, squeezed
    // to fit; drawn over the dim, the cubes and the rings, so nothing hides a name.
    const BARS = IBERIAN_MAP.hexes.flatMap((hex) => {
        const name = IBERIAN_MAP.nameOf(hex.id)
        const kind = hex.kind
        return name && isBarKind(kind)
            ? [
                  {
                      hexId: hex.id,
                      name,
                      center: hexCenter(hex.id),
                      fill: BAR_FILL[kind],
                      ink: BAR_INK[kind],
                      width: nameWidth(name),
                      squeezed: nameSqueezed(name)
                  }
              ]
            : []
    })
</script>

<g class="bars" aria-hidden="true" pointer-events="none">
    {#each BARS as bar (bar.hexId)}
        <g transform="translate({bar.center.x} {bar.center.y})" data-bar={bar.hexId}>
            <rect
                x={BAR.x}
                y={BAR.y}
                width={BAR.width}
                height={BAR.height}
                rx={BAR.radius}
                fill={bar.fill}
                stroke="var(--br-bar-edge)"
                stroke-width="0.6"
            ></rect>
            <text
                class="name"
                y={NAME.baseline}
                font-size={NAME.size}
                fill={bar.ink}
                data-width={bar.width}
                textLength={bar.squeezed ? bar.width : undefined}
                lengthAdjust={bar.squeezed ? 'spacingAndGlyphs' : undefined}>{bar.name}</text
            >
        </g>
    {/each}
</g>

<style>
    .name {
        font-family: var(--br-font-map);
        font-weight: 700;
        text-anchor: middle;
    }
</style>
