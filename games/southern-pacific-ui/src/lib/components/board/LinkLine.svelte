<script lang="ts">
    import { SP_MAP, type RailroadId } from '@tabletop/southern-pacific'
    import { FREE_LINK_WIDTH, OWNED_LINK_WIDTH } from '$lib/utils/boardLayout.js'
    import { RAILROAD_STYLE } from '$lib/utils/railroadStyle.js'

    let { linkId, owner }: { linkId: string; owner: RailroadId | undefined } = $props()

    const ends = $derived(SP_MAP.link(linkId).ends.map((cityId) => SP_MAP.city(cityId)))
</script>

<!-- A free link is a thin grey line; an owned link a thick line in its railroad's colour. -->
<line
    x1={ends[0].x}
    y1={ends[0].y}
    x2={ends[1].x}
    y2={ends[1].y}
    stroke={owner ? RAILROAD_STYLE[owner].fill : 'var(--sp-free-link)'}
    stroke-width={owner ? OWNED_LINK_WIDTH : FREE_LINK_WIDTH}
    stroke-linecap="round"
></line>
