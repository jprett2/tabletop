<script lang="ts">
    import { IBERIAN_MAP } from '@tabletop/iberian-railways'
    import { getGameSession } from '$lib/model/sessionContext.svelte.js'
    import { HEX_RADIUS, hexCenter, hexPoints } from '$lib/utils/boardGeometry.js'
    import { RING, TAG, tagBox } from '$lib/utils/hexLayout.js'
    import { money } from '$lib/utils/wording.js'

    const gameSession = getGameSession()

    // Each pick's gold ring with an ink hairline inside it, and a white tag with a gold edge in
    // its next cube slot giving the figure that cube would cost (or the card's value).
    const picks = $derived(
        gameSession.boardPicks.map((pick) => {
            const figure = money(pick.figure)
            const center = hexCenter(pick.hexId)
            const here = gameSession.cubesByHex.get(pick.hexId)?.length ?? 0
            return {
                hexId: pick.hexId,
                center,
                figure,
                ring: hexPoints(center, HEX_RADIUS * RING.pick.scale),
                hairline: hexPoints(center, HEX_RADIUS * RING.pickHairline.scale),
                tag: tagBox(IBERIAN_MAP.kind(pick.hexId), here, figure)
            }
        })
    )

    // Each staged hex: a heavy ink outline, with no tag.
    const staged = $derived(
        gameSession.stagedHexes.map((hexId) => ({
            hexId,
            points: hexPoints(hexCenter(hexId), HEX_RADIUS * RING.staged.scale)
        }))
    )
</script>

<g class="pick-marks" aria-hidden="true" pointer-events="none">
    {#each staged as hex (hex.hexId)}
        <polygon
            points={hex.points}
            fill="none"
            stroke="var(--br-ink)"
            stroke-width={RING.staged.width}
            data-staged={hex.hexId}
        ></polygon>
    {/each}
    {#each picks as pick (pick.hexId)}
        <polygon
            points={pick.ring}
            fill="none"
            stroke="var(--br-gold)"
            stroke-width={RING.pick.width}
        ></polygon>
        <polygon
            points={pick.hairline}
            fill="none"
            stroke="var(--br-ink)"
            stroke-width={RING.pickHairline.width}
        ></polygon>
        <g transform="translate({pick.center.x} {pick.center.y})" data-tag={pick.hexId}>
            <rect
                x={pick.tag.x}
                y={pick.tag.y}
                width={pick.tag.width}
                height={pick.tag.height}
                rx="3.75"
                fill="var(--br-tag)"
                stroke="var(--br-gold)"
                stroke-width="1.2"
            ></rect>
            <text
                class="tag"
                x={pick.tag.x + pick.tag.width / 2}
                y={pick.tag.y + pick.tag.height / 2 + TAG.size * 0.36}
                font-size={TAG.size}
                fill="var(--br-ink)">{pick.figure}</text
            >
        </g>
    {/each}
</g>

<style>
    .tag {
        font-family: var(--br-font-map);
        font-weight: 700;
        text-anchor: middle;
    }
</style>
