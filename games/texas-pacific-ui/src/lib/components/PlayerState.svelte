<script lang="ts">
    import { cashKey, playerCardKey } from '$lib/animators/motion.svelte.js'
    import { getGameSession } from '$lib/model/sessionContext.svelte.js'
    import { playerView } from '$lib/utils/players.js'
    import { RAILROAD_STYLE } from '$lib/utils/railroadStyle.js'
    import RanchIcon from './RanchIcon.svelte'

    let { playerId }: { playerId: string } = $props()

    const gameSession = getGameSession()

    const view = $derived(playerView(gameSession.gameState, playerId))
    const name = $derived(gameSession.getPlayerName(playerId))
    // Once the game is over nothing more is paid: the card keeps the cash and what is held.
    const final = $derived(gameSession.gameState.result !== undefined)

    function count(shares: number): string {
        return shares > 1 ? ` ×${shares}` : ''
    }
</script>

<section
    class="player"
    class:acting={view.acting}
    aria-label={name}
    style:--seat={gameSession.colors.getPlayerBgColorValue(playerId)}
    data-player={playerId}
    {@attach gameSession.motion.target(playerCardKey(playerId))}
>
    <div class="head">
        <span class="name">{name}</span>
        {#if view.acting}
            <span class="to-act">to act</span>
        {/if}
        <span class="cash" {@attach gameSession.motion.target(cashKey(playerId))}
            ><small>Cash</small> ${gameSession.motion.shown(cashKey(playerId), view.cash)}</span
        >
    </div>
    {#each view.lines as line (line.railroadId)}
        <div class="line">
            <span class="cube" style:background={RAILROAD_STYLE[line.railroadId].fill}></span>
            <span class="what">{RAILROAD_STYLE[line.railroadId].short}{count(line.shares)}</span>
            {#if !final}
                <span class="amount">+${line.amount}</span>
            {/if}
        </div>
    {/each}
    {#if view.ranches > 0}
        <div class="line">
            <span class="ranch"><RanchIcon size={16} /></span>
            <span class="what">Ranch ×{view.ranches}</span>
            {#if !final}
                <span class="amount">+${view.ranchIncome}</span>
            {/if}
        </div>
    {/if}
    {#if !final}
        <div class="total">
            <span>Next dividend</span>
            <span class="amount">+${view.nextDividend}</span>
        </div>
    {/if}
</section>

<style>
    /* A white card, its left edge in the seat's colour, and an edge in that colour all round
       while the seat acts. Drawn as inset shadows, so the edges follow the rounded corners. */
    .player {
        padding: 8px 12px 8px 19px;
        border: 1px solid var(--tp-line);
        border-radius: var(--tp-radius);
        background: var(--tp-panel);
        box-shadow: inset 7px 0 0 var(--seat);
        color: var(--tp-ink);
        font-size: 14px;
    }

    .player.acting {
        border-color: var(--seat);
        box-shadow:
            inset 7px 0 0 var(--seat),
            inset 0 0 0 2px var(--seat);
    }

    .head {
        display: flex;
        gap: 8px;
        align-items: baseline;
        min-width: 0;
        margin-bottom: 3px;
        padding-bottom: 4px;
        border-bottom: 1px solid var(--tp-line);
    }

    /* A long name gives way to the cash, ending in "…"; the card is named in full. */
    .name {
        flex: 0 1 auto;
        min-width: 0;
        overflow: hidden;
        font-size: 15px;
        font-weight: 800;
        letter-spacing: 0.08em;
        text-overflow: ellipsis;
        text-transform: uppercase;
        white-space: nowrap;
    }

    .to-act {
        flex: none;
        color: var(--tp-muted);
        font-size: 13px;
        font-style: italic;
        font-weight: 600;
        white-space: nowrap;
    }

    .cash {
        flex: none;
        margin-left: auto;
        font-size: 18px;
        font-weight: 800;
        font-variant-numeric: tabular-nums;
        white-space: nowrap;
    }

    .cash small {
        color: var(--tp-muted);
        font-size: 13px;
        font-weight: 500;
    }

    .line,
    .total {
        display: flex;
        gap: 8px;
        align-items: center;
        min-height: 22px;
    }

    .cube {
        flex: none;
        width: 12px;
        height: 12px;
        border: 1px solid var(--tp-cube-edge);
        border-radius: 2px;
    }

    .ranch {
        display: inline-flex;
        flex: none;
        width: 12px;
        justify-content: center;
    }

    .what {
        flex: 1 1 auto;
        min-width: 0;
    }

    .amount {
        flex: none;
        margin-left: auto;
        font-variant-numeric: tabular-nums;
        font-weight: 700;
    }

    .total {
        margin-top: 2px;
        padding-top: 3px;
        border-top: 1px solid var(--tp-line);
        font-weight: 700;
    }

    /* With nothing held, the heading's rule is the only one over the total. */
    .head + .total {
        margin-top: 0;
        padding-top: 0;
        border-top: 0;
    }
</style>
