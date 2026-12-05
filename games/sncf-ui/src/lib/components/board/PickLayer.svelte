<script lang="ts">
    import type { HexId } from '@tabletop/sncf'
    import { getGameSession } from '$lib/model/sessionContext.svelte.js'
    import { HEX_RADIUS } from '$lib/utils/boardLayout.js'

    const gameSession = getGameSession()

    // A pick's ring, just inside its edge: a gold band with a fine ink rule inside it, crisp on a
    // light hex and on the dimmed ones round it.
    const RING = { gold: 3.6, ink: 1, inset: 2.4 }

    const picks = $derived(gameSession.picks)

    // While there are picks, every other hex lies under one flat translucent layer: a single path
    // of their outlines, never opacity on a group.
    const dim = $derived.by(() => {
        if (picks.length === 0) return ''
        const picked = new Set<HexId>(picks)
        const layout = gameSession.layout
        return gameSession.board.hexes
            .filter((hex) => !picked.has(hex.id))
            .map((hex) => layout.outline(layout.center(hex.id)))
            .join('')
    })

    // The pick's accessible name: the city, or the kind of hex.
    function label(hexId: HexId): string {
        const city = gameSession.board.cityIn(hexId)
        if (city) return city.name
        return gameSession.board.kind(hexId) === 'suburb' ? 'Suburb' : 'Hex'
    }

    function onKey(event: KeyboardEvent, hexId: HexId) {
        if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault()
            void gameSession.pressPick(hexId)
        }
    }
</script>

{#if dim}
    <path class="dim" d={dim} fill="var(--sn-dim)" fill-opacity="0.3" aria-hidden="true"></path>
{/if}
<!-- The hex the build's last track entered, outlined in ink for the builder. -->
{#if gameSession.lastTrack}
    <polygon
        class="last-track"
        points={gameSession.layout.points(
            gameSession.layout.center(gameSession.lastTrack.hexId),
            HEX_RADIUS - 1.5
        )}
        fill="none"
        stroke="var(--sn-ink)"
        stroke-width="3"
        stroke-linejoin="round"
        pointer-events="none"
        aria-hidden="true"
    ></polygon>
{/if}
<!-- The picks: the hexes the build may enter, or the cities the picked railroad may start in. Each
     whole hex takes the press, inside its ring; nothing else on the map takes a press. -->
<g class="picks">
    {#each picks as hexId (hexId)}
        {@const center = gameSession.layout.center(hexId)}
        <g
            class="pick"
            role="button"
            tabindex="0"
            aria-label={label(hexId)}
            aria-disabled={!gameSession.canAct}
            data-pick={hexId}
            onclick={() => gameSession.pressPick(hexId)}
            onkeydown={(event) => onKey(event, hexId)}
        >
            <polygon
                class="hit"
                points={gameSession.layout.points(center)}
                fill="none"
                pointer-events="all"
            ></polygon>
            <polygon
                points={gameSession.layout.points(center, HEX_RADIUS - RING.inset)}
                fill="none"
                stroke="var(--sn-gold)"
                stroke-width={RING.gold}
                stroke-linejoin="round"
                pointer-events="none"
            ></polygon>
            <polygon
                points={gameSession.layout.points(
                    center,
                    HEX_RADIUS - RING.inset - RING.gold / 2 - RING.ink / 2
                )}
                fill="none"
                stroke="var(--sn-ink)"
                stroke-width={RING.ink}
                stroke-linejoin="round"
                pointer-events="none"
            ></polygon>
        </g>
    {/each}
</g>

<style>
    .pick {
        cursor: pointer;
        outline: none;
    }

    .pick[aria-disabled='true'] {
        cursor: default;
    }

    /* Keyboard focus only: an ink edge round the focused pick. */
    .pick:focus-visible .hit {
        stroke: var(--sn-ink);
        stroke-width: 2.5;
    }
</style>
