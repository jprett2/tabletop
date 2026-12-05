<script lang="ts">
    import type { RailroadCardView } from '$lib/model/session.svelte.js'
    import { railroadCardKey } from '$lib/animators/motion.svelte.js'
    import { getGameSession } from '$lib/model/sessionContext.svelte.js'
    import { RAILROAD_STYLE, railroadName } from '$lib/utils/style.js'

    // A colour group's card: the band in its colour with its name and, for a large railroad, a
    // square a group it holds; under it "Cubes left n", "Unused" or "Part of Blue". A card the
    // player may pick is a button with a gold edge; the railroad whose last cube is on the board
    // has a dark edge.
    let { card }: { card: RailroadCardView } = $props()

    const gameSession = getGameSession()

    const style = $derived(RAILROAD_STYLE[card.railroadId])
    const name = $derived(railroadName(card.railroadId))
    const line = $derived(
        card.status === 'started'
            ? `Cubes left ${card.cubesLeft ?? 0}`
            : card.status === 'part' && card.partOf
              ? `Part of ${railroadName(card.partOf)}`
              : 'Unused'
    )
    const label = $derived(
        card.groups.length > 1
            ? `${name}, holding ${card.groups.map(railroadName).join(' and ')}: ${line}`
            : `${name}: ${line}`
    )
</script>

{#snippet face()}
    <span class="band">
        <span class="name">{name}</span>
        {#if card.groups.length > 1}
            <span class="groups" aria-hidden="true">
                {#each card.groups as groupId (groupId)}
                    <span class="group" style:--group={RAILROAD_STYLE[groupId].fill}></span>
                {/each}
            </span>
        {/if}
    </span>
    <span class="body">
        {#if card.status === 'started'}
            <span>Cubes left</span><b>{card.cubesLeft}</b>
        {:else}
            <span class="quiet">{line}</span>
        {/if}
    </span>
{/snippet}

{#if card.pickable}
    <button
        type="button"
        class="card pick {card.status}"
        style:--fill={style.fill}
        style:--on-fill={style.text}
        aria-label={label}
        disabled={!gameSession.canAct}
        onclick={() => gameSession.chooseRailroadCard(card.railroadId)}
        {@attach gameSession.motion.target(railroadCardKey(card.railroadId))}
    >
        {@render face()}
    </button>
{:else}
    <div
        class="card {card.status}"
        class:ran-out={card.ranOut}
        style:--fill={style.fill}
        style:--on-fill={style.text}
        role="group"
        aria-label={label}
        {@attach gameSession.motion.target(railroadCardKey(card.railroadId))}
    >
        {@render face()}
    </div>
{/if}

<style>
    .card {
        display: flex;
        flex-direction: column;
        min-width: 0;
        padding: 0;
        overflow: hidden;
        border: 1px solid var(--cm-line);
        border-radius: 6px;
        background: var(--cm-panel);
        color: var(--cm-ink);
        font: inherit;
        text-align: left;
    }

    .card.pick {
        border: 2.5px solid var(--cm-gold);
        cursor: pointer;
    }

    .card.pick:disabled {
        cursor: default;
    }

    .card.ran-out {
        border: 2.5px solid var(--cm-ink);
    }

    .band {
        display: flex;
        gap: 6px;
        align-items: center;
        justify-content: space-between;
        min-height: 22px;
        padding: 2px 8px;
        background: var(--fill);
        color: var(--on-fill);
        font-size: 13px;
        font-weight: 750;
    }

    /* A group not started reads on a quiet band, its colour down the left edge. */
    .unused .band,
    .part .band {
        box-shadow: inset 5px 0 0 var(--fill);
        background: var(--cm-panel-quiet);
        color: var(--cm-ink);
        padding-left: 12px;
    }

    .name {
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
    }

    .groups {
        display: inline-flex;
        flex: none;
        gap: 2px;
    }

    .group {
        width: 10px;
        height: 10px;
        border: 1.5px solid var(--cm-on-railroad-dark);
        border-radius: 2px;
        background: var(--group);
    }

    .body {
        display: flex;
        align-items: baseline;
        justify-content: space-between;
        padding: 4px 7px 5px;
        font-size: 13px;
    }

    .body b {
        font-weight: 750;
        font-variant-numeric: tabular-nums;
    }

    .quiet {
        color: var(--cm-muted);
    }
</style>
