<script lang="ts">
    import { IBERIAN_MAP, type HexId } from '@tabletop/iberian-railways'
    import { getGameSession } from '$lib/model/sessionContext.svelte.js'
    import { hexCenter, hexPoints } from '$lib/utils/boardGeometry.js'
    import { KIND_WORD } from '$lib/utils/hexStyle.js'
    import { money } from '$lib/utils/wording.js'

    const gameSession = getGameSession()

    // The hexes are the map's only press targets: each pick, and each staged hex, which a press
    // takes back. None while a save is in flight.
    const targets = $derived([
        ...gameSession.boardPicks.map((pick) => ({
            hexId: pick.hexId,
            label: `${place(pick.hexId)} ${money(pick.figure)}`,
            staged: false
        })),
        ...gameSession.unstageableHexes.map((hexId) => ({
            hexId,
            label: `${place(hexId)}, staged`,
            staged: true
        }))
    ])

    function place(hexId: HexId): string {
        return IBERIAN_MAP.nameOf(hexId) ?? KIND_WORD[IBERIAN_MAP.kind(hexId)]
    }

    function onKey(event: KeyboardEvent, hexId: HexId) {
        if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault()
            void gameSession.pressHex(hexId)
        }
    }
</script>

<g class="targets">
    {#each targets as target (target.hexId)}
        <polygon
            class="target"
            points={hexPoints(hexCenter(target.hexId))}
            fill="none"
            pointer-events="all"
            role="button"
            tabindex="0"
            aria-label={target.label}
            aria-disabled={!gameSession.canAct}
            data-pick={target.staged ? undefined : target.hexId}
            data-unstage={target.staged ? target.hexId : undefined}
            onclick={() => gameSession.pressHex(target.hexId)}
            onkeydown={(event) => onKey(event, target.hexId)}
        ></polygon>
    {/each}
</g>

<style>
    .target {
        cursor: pointer;
        outline: none;
    }

    .target[aria-disabled='true'] {
        cursor: default;
    }

    .target:focus-visible {
        stroke: var(--br-ink);
        stroke-width: 2.5;
    }
</style>
