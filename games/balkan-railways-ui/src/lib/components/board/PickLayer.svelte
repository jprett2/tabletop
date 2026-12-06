<script lang="ts">
    import { BALKAN_MAP, type HexId } from '@tabletop/balkan-railways'
    import { getGameSession } from '$lib/model/sessionContext.svelte.js'
    import { HEX_RADIUS, hexCenter, hexOutline, hexPoints } from '$lib/utils/boardGeometry.js'
    import { TAG_SIZE, tagBox } from '$lib/utils/hexLayout.js'
    import { KIND_WORD } from '$lib/utils/hexStyle.js'
    import { money } from '$lib/utils/wording.js'
    import HexName from './HexName.svelte'

    const gameSession = getGameSession()

    const picks = $derived(
        gameSession.boardPicks.map((pick) => {
            const figure = money(pick.figure)
            const name = BALKAN_MAP.nameOf(pick.hexId)
            return {
                ...pick,
                name,
                center: hexCenter(pick.hexId),
                figure,
                tag: tagBox(figure)
            }
        })
    )

    // While there are picks, every other hex lies under one flat translucent layer: a single
    // path of their outlines, never opacity on a group.
    const dim = $derived.by(() => {
        if (picks.length === 0) return ''
        const picked = new Set<HexId>(picks.map((pick) => pick.hexId))
        return BALKAN_MAP.hexes
            .filter((hex) => !picked.has(hex.id))
            .map((hex) => hexOutline(hexCenter(hex.id)))
            .join('')
    })

    const unstage = $derived(gameSession.unstageableHex)

    function place(hexId: HexId): string {
        return BALKAN_MAP.nameOf(hexId) ?? KIND_WORD[BALKAN_MAP.kind(hexId)]
    }

    function onKey(event: KeyboardEvent, hexId: HexId) {
        if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault()
            void gameSession.pressHex(hexId)
        }
    }
</script>

{#if dim}
    <path class="dim" d={dim} fill="var(--br-dim)" fill-opacity="0.34" aria-hidden="true"></path>
{/if}
<g class="picks">
    {#each picks as pick (pick.hexId)}
        <g
            class="pick"
            role="button"
            tabindex="0"
            aria-label="{place(pick.hexId)} {pick.figure}"
            aria-disabled={!gameSession.canAct}
            data-pick={pick.hexId}
            onclick={() => gameSession.pressHex(pick.hexId)}
            onkeydown={(event) => onKey(event, pick.hexId)}
        >
            <polygon class="hit" points={hexPoints(pick.center)} fill="none" pointer-events="all"
            ></polygon>
            <polygon
                points={hexPoints(pick.center, HEX_RADIUS * 0.88)}
                fill="none"
                stroke="var(--br-gold)"
                stroke-width="4.2"
                pointer-events="none"
            ></polygon>
            <polygon
                points={hexPoints(pick.center, HEX_RADIUS * 0.8)}
                fill="none"
                stroke="var(--br-ink)"
                stroke-width="1"
                pointer-events="none"
            ></polygon>
            {#if pick.name}
                <!-- The name again over the ring, so the ring never cuts it. -->
                <HexName hexId={pick.hexId} name={pick.name} />
            {/if}
            <g transform="translate({pick.center.x} {pick.center.y})" pointer-events="none">
                <rect
                    x={pick.tag.x}
                    y={pick.tag.y}
                    width={pick.tag.width}
                    height={pick.tag.height}
                    rx="4"
                    fill="var(--br-ink)"
                ></rect>
                <text
                    class="tag"
                    x={pick.tag.x + pick.tag.width / 2}
                    y={pick.tag.y + 12.9}
                    font-size={TAG_SIZE}
                    fill="var(--br-on-ink)">{pick.figure}</text
                >
            </g>
        </g>
    {/each}
    {#if unstage}
        {@const center = hexCenter(unstage)}
        <g
            class="pick"
            role="button"
            tabindex="0"
            aria-label="{place(unstage)}, staged"
            aria-disabled={!gameSession.canAct}
            data-unstage={unstage}
            onclick={() => gameSession.pressHex(unstage)}
            onkeydown={(event) => onKey(event, unstage)}
        >
            <polygon class="hit" points={hexPoints(center)} fill="none" pointer-events="all"
            ></polygon>
        </g>
    {/if}
</g>

<style>
    .pick {
        cursor: pointer;
        outline: none;
    }

    .pick[aria-disabled='true'] {
        cursor: default;
    }

    .pick:focus-visible .hit {
        stroke: var(--br-ink);
        stroke-width: 2.5;
    }

    .tag {
        font-family: var(--br-font-map);
        font-weight: 700;
        text-anchor: middle;
    }
</style>
