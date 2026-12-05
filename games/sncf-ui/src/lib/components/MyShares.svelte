<script lang="ts">
    import { getGameSession } from '$lib/model/sessionContext.svelte.js'
    import { RAILROAD_ORDER, RAILROAD_STYLE } from '$lib/utils/style.js'
    import Holdings from './Holdings.svelte'

    // The player's own holdings: every colour with its count, the ones not held muted, so the panel
    // never changes shape; the share count against the limit, and the score. On a phone the colours
    // take one row.
    let { compact = false }: { compact?: boolean } = $props()

    const gameSession = getGameSession()

    const playerId = $derived(gameSession.myPlayerId)
    const count = $derived(playerId === undefined ? 0 : gameSession.shareCountOf(playerId))
    const over = $derived(count > gameSession.stockLimit)
</script>

{#if gameSession.myShares}
    {@const holdings = gameSession.myShares}
    <section class="shares" class:compact aria-label="My shares">
        <div class="title">
            <span class="label">My shares</span>
            <span class="count" class:over>{count} / {gameSession.stockLimit}</span>
        </div>
        {#if compact}
            <Holdings {holdings} label="Holdings" />
        {:else}
            <ul class="rows" aria-label="Holdings">
                {#each RAILROAD_ORDER as railroadId (railroadId)}
                    {@const style = RAILROAD_STYLE[railroadId]}
                    <li class:zero={holdings[railroadId] === 0}>
                        <span class="cube" style:--fill={style.fill} aria-hidden="true"></span>
                        <span class="name">{style.name}</span>
                        <b>{holdings[railroadId]}</b>
                    </li>
                {/each}
            </ul>
        {/if}
        <div class="foot">
            <span>{gameSession.gameOver ? 'Score' : 'Score now'}</span>
            <b>{gameSession.myScore}</b>
        </div>
    </section>
{/if}

<style>
    .shares {
        display: flex;
        flex-direction: column;
        gap: 6px;
        padding: 9px 12px;
        border: 1px solid var(--sn-line);
        border-radius: 10px;
        background: var(--sn-panel);
        color: var(--sn-ink);
    }

    .title {
        display: flex;
        align-items: baseline;
        justify-content: space-between;
    }

    .label {
        color: var(--sn-muted);
        font-size: 12px;
        font-weight: 800;
        letter-spacing: 0.12em;
        text-transform: uppercase;
    }

    .count {
        font-size: 15px;
        font-weight: 800;
    }

    .count.over {
        color: var(--sn-over);
    }

    .rows {
        display: flex;
        flex-direction: column;
        margin: 0;
        padding: 0;
        list-style: none;
    }

    .rows li {
        display: grid;
        grid-template-columns: 14px minmax(0, 1fr) auto;
        gap: 8px;
        align-items: center;
        min-height: 27px;
        border-bottom: 1px solid var(--sn-hover-tint);
        font-size: 14px;
    }

    .rows b {
        font-size: 15px;
        font-weight: 800;
    }

    .rows .zero {
        color: var(--sn-muted);
    }

    .rows .zero b {
        font-weight: 600;
    }

    .cube {
        display: inline-block;
        width: 11px;
        height: 11px;
        border: 1px solid var(--sn-ink);
        border-radius: 2px;
        background: var(--fill);
    }

    .foot {
        display: flex;
        align-items: baseline;
        justify-content: space-between;
        padding-top: 2px;
        font-size: 14px;
        font-weight: 600;
    }

    .foot b {
        font-size: 22px;
        font-weight: 800;
    }

    /* On a phone the colours take one row, spread across the panel. */
    .compact :global(.holdings) {
        justify-content: space-between;
    }

    .compact :global(.holdings li) {
        font-size: 15px;
    }

    .compact .foot b {
        font-size: 20px;
    }
</style>
