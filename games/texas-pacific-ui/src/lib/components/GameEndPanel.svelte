<script lang="ts">
    import { CalledGameEnding } from '@tabletop/frontend-components'
    import { getGameSession } from '$lib/model/sessionContext.svelte.js'
    import { endTitle, endView, tiebreakLine } from '$lib/utils/gameEnd.js'
    import Band from './Band.svelte'
    import SeatChip from './SeatChip.svelte'

    const gameSession = getGameSession()

    const view = $derived(endView(gameSession.gameState))
    const nameOf = (playerId: string) => gameSession.getPlayerName(playerId)
    const tiebreak = $derived(tiebreakLine(view))
</script>

<!-- A called game ends in the platform's words for the call. Otherwise the winner line in the
band, then every player ranked by cash, the winners outlined. -->
<div class="game-end" data-testid="game-end">
    {#if gameSession.gameCall}
        <div class="called">
            <CalledGameEnding />
        </div>
    {:else}
        <Band title={endTitle(view, nameOf)} aside={`Game over after round ${view.round}`} />
        {#if tiebreak}
            <p class="tiebreak">{tiebreak}</p>
        {/if}
        <ol class="ranks" aria-label="Final cash">
            {#each view.ranked as rank (rank.playerId)}
                <li
                    class="rank"
                    class:winner={rank.winner}
                    aria-label={`${rank.place}. ${nameOf(rank.playerId)} $${rank.cash}`}
                >
                    <span class="place" aria-hidden="true">{rank.place}</span>
                    <SeatChip playerId={rank.playerId} size={24} named={false} />
                    <span class="name" aria-hidden="true">{nameOf(rank.playerId)}</span>
                    <span class="cash" aria-hidden="true">${rank.cash}</span>
                </li>
            {/each}
        </ol>
    {/if}
</div>

<style>
    .called {
        padding: 10px 12px;
        color: var(--tp-ink);
        font-size: 15px;
    }

    .tiebreak {
        margin: 0;
        padding: 6px 12px 0;
        color: var(--tp-ink);
        font-size: 14px;
        font-weight: 600;
    }

    /* One row of equal boxes, as many to a line as fit at 150 px. */
    .ranks {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
        gap: 8px;
        margin: 0;
        padding: 8px 12px 10px;
        list-style: none;
    }

    .rank {
        display: flex;
        gap: 8px;
        align-items: center;
        min-width: 0;
        min-height: 36px;
        padding: 4px 10px;
        border: 1px solid var(--tp-line);
        border-radius: 7px;
        background: var(--tp-panel);
        color: var(--tp-ink);
    }

    .rank.winner {
        border: 2px solid var(--tp-ink);
        padding: 3px 9px;
    }

    .place {
        flex: none;
        color: var(--tp-muted);
        font-size: 14px;
        font-weight: 700;
        font-variant-numeric: tabular-nums;
    }

    /* A long name gives way to the cash, ending in "…"; the box is named in full. */
    .name {
        flex: 1 1 auto;
        min-width: 0;
        overflow: hidden;
        font-size: 15px;
        font-weight: 600;
        text-overflow: ellipsis;
        white-space: nowrap;
    }

    .cash {
        flex: none;
        font-size: 18px;
        font-weight: 800;
        font-variant-numeric: tabular-nums;
    }

    /* Two to a row on a phone. */
    @media (max-width: 639px) {
        .ranks {
            grid-template-columns: repeat(2, minmax(0, 1fr));
            gap: 6px;
            padding: 6px 10px 8px;
        }

        .rank {
            gap: 6px;
            padding: 4px 8px;
        }

        .rank.winner {
            padding: 3px 7px;
        }

        .cash {
            font-size: 16px;
        }
    }
</style>
