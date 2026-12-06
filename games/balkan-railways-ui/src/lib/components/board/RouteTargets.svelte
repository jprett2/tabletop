<script lang="ts">
    import { tick } from 'svelte'
    import { BALKAN_MAP, type HexId } from '@tabletop/balkan-railways'
    import { getGameSession } from '$lib/model/sessionContext.svelte.js'
    import { hexCenter, hexPoints } from '$lib/utils/boardGeometry.js'
    import { KIND_WORD } from '$lib/utils/hexStyle.js'
    import { badgeAt, focusNextInReach, railwayShape } from '$lib/utils/routeMarks.js'
    import { placeCubes } from '$lib/utils/trackDrawing.js'

    // The route picker's top layer: each picked railway's number on an ink disc, and a press
    // target on every hex of a railway that may come next. Hexes stay the only targets.
    const gameSession = getGameSession()

    const placed = $derived(placeCubes(gameSession.cubesByHex))
    const badges = $derived(
        gameSession.routePicked.flatMap((railway, index) => {
            const at = badgeAt(railwayShape(placed, railway))
            return at ? [{ number: index + 1, at, playerId: railway.playerId }] : []
        })
    )
    const targets = $derived(
        [...gameSession.routeCandidatesByHex].map(([hexId, railways]) => ({
            hexId,
            center: hexCenter(hexId),
            owners: railways.map((railway) => gameSession.getPlayerName(railway.playerId))
        }))
    )

    function place(hexId: HexId): string {
        return BALKAN_MAP.nameOf(hexId) ?? KIND_WORD[BALKAN_MAP.kind(hexId)]
    }

    // A pick by keyboard that takes this hex out of reach hands focus on, as the chooser does.
    async function onKey(event: KeyboardEvent, hexId: HexId) {
        const target = event.currentTarget
        if ((event.key !== 'Enter' && event.key !== ' ') || !(target instanceof Element)) {
            return
        }
        event.preventDefault()
        await gameSession.pressHex(hexId)
        await tick()
        if (!target.isConnected) {
            focusNextInReach(target.ownerDocument)
        }
    }
</script>

{#if gameSession.choosingRoute}
    <g class="route-badges" pointer-events="none">
        {#each badges as badge (badge.number)}
            <g
                transform="translate({badge.at.x - 9} {badge.at.y - 10})"
                role="img"
                aria-label="{badge.number} {gameSession.getPlayerName(badge.playerId)}"
                data-route-badge={badge.number}
            >
                <circle r="7.5" fill="var(--br-ink)" stroke="var(--br-panel)" stroke-width="1.4"
                ></circle>
                <text class="badge" y="3.6" font-size="10" fill="var(--br-on-ink)"
                    >{badge.number}</text
                >
            </g>
        {/each}
    </g>
    <g class="route-targets">
        {#each targets as target (target.hexId)}
            <polygon
                class="target"
                points={hexPoints(target.center)}
                fill="none"
                pointer-events="all"
                role="button"
                tabindex="0"
                aria-label="{place(target.hexId)}, {target.owners.join(' or ')}"
                aria-disabled={!gameSession.canAct}
                data-route-hex={target.hexId}
                onclick={() => gameSession.pressHex(target.hexId)}
                onkeydown={(event) => onKey(event, target.hexId)}
            ></polygon>
        {/each}
    </g>
{/if}

<style>
    .badge {
        font-family: var(--br-font-ui);
        font-weight: 800;
        text-anchor: middle;
    }

    .target {
        cursor: pointer;
        outline: none;
    }

    .target:focus-visible {
        stroke: var(--br-ink);
        stroke-width: 2.5;
    }
</style>
