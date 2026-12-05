<script lang="ts">
    import type { RailroadId } from '@tabletop/gulf-mobile-ohio'
    import { cashKey, playerCardKey, vpKey } from '$lib/animators/motion.svelte.js'
    import { getGameSession } from '$lib/model/sessionContext.svelte.js'
    import type { PlayerCardView } from '$lib/utils/tableStatus.js'
    import RailroadPill from './RailroadPill.svelte'
    import SeatChip from './SeatChip.svelte'

    // A player's card on the Players tab (Colorado Midland's PlayerCard): the seat chip and name,
    // "to act" on the seat acting, the true VP total, then Cash and the Charter and Common shares
    // held, as railroad pills. No score track is drawn.
    let { card }: { card: PlayerCardView } = $props()

    const gameSession = getGameSession()

    const name = $derived(gameSession.getPlayerName(card.playerId))

    // While a change plays, VP and cash count to their new totals.
    const motion = gameSession.motion
</script>

{#snippet held(railroadIds: RailroadId[])}
    {#if railroadIds.length === 0}
        <span class="none">–</span>
    {:else}
        <span class="pills">
            {#each railroadIds as railroadId (railroadId)}
                <RailroadPill {railroadId} />
            {/each}
        </span>
    {/if}
{/snippet}

<section
    class="card"
    class:acting={card.acting}
    aria-label={name}
    {@attach motion.target(playerCardKey(card.playerId))}
>
    <div class="head">
        <span class="who">
            <SeatChip playerId={card.playerId} />
            <span class="name" title={name}>{name}</span>
            {#if card.acting}<span class="to-act">to act</span>{/if}
        </span>
        <span class="vp"
            ><small>VP</small>
            <b {@attach motion.target(vpKey(card.playerId))}
                >{motion.shown(vpKey(card.playerId), card.vp)}</b
            ></span
        >
    </div>
    <dl class="rows">
        <dt>Cash</dt>
        <dd>
            <b {@attach motion.target(cashKey(card.playerId))}
                >${motion.shown(cashKey(card.playerId), card.cash)}</b
            >
        </dd>
        <dt>Charter</dt>
        <dd>{@render held(card.charterIds)}</dd>
        <dt>Common</dt>
        <dd>{@render held(card.commonIds)}</dd>
    </dl>
</section>

<style>
    .card {
        display: flex;
        flex-direction: column;
        gap: 6px;
        padding: 9px 11px 10px;
        border: 1px solid var(--gmo-line);
        border-radius: 8px;
        background: var(--gmo-panel);
        color: var(--gmo-ink);
        text-align: left;
    }

    .card.acting {
        border: 1.5px solid var(--gmo-ink);
        box-shadow: 0 0 0 1px var(--gmo-ink);
    }

    .head {
        display: flex;
        gap: 8px;
        align-items: center;
        justify-content: space-between;
        min-width: 0;
        padding-bottom: 6px;
        border-bottom: 1px solid var(--gmo-line);
    }

    .who {
        display: flex;
        gap: 8px;
        align-items: center;
        min-width: 0;
    }

    .name {
        overflow: hidden;
        font-size: 14px;
        font-weight: 800;
        letter-spacing: 0.06em;
        text-overflow: ellipsis;
        text-transform: uppercase;
        white-space: nowrap;
    }

    .to-act {
        flex: none;
        color: var(--gmo-muted);
        font-size: 12px;
        font-style: italic;
    }

    .vp {
        flex: none;
        font-variant-numeric: tabular-nums;
    }

    .vp small {
        color: var(--gmo-muted);
        font-size: 11px;
        font-weight: 700;
    }

    .vp b {
        font-size: 19px;
        font-weight: 800;
    }

    .rows {
        display: grid;
        grid-template-columns: auto minmax(0, 1fr);
        gap: 5px 8px;
        align-items: center;
        margin: 0;
        font-size: 13px;
    }

    dt {
        color: var(--gmo-muted);
    }

    dd {
        display: flex;
        justify-content: flex-end;
        margin: 0;
        min-width: 0;
    }

    .pills {
        display: flex;
        flex-wrap: wrap;
        gap: 3px;
        justify-content: flex-end;
    }

    .none {
        color: var(--gmo-muted);
    }
</style>
