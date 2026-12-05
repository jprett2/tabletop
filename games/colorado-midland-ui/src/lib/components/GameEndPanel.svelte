<script lang="ts">
    import { CalledGameEnding } from '@tabletop/frontend-components'
    import { getGameSession } from '$lib/model/sessionContext.svelte.js'
    import SeatChip from './SeatChip.svelte'

    // The end of the game: the winner line in the band ("Rhys wins", or "Rhys and Imre share the
    // win") with "Game over after round 5" at its right, then every seat ranked by final VP, the
    // winners outlined. A game its players called shows the platform's own ending.
    const gameSession = getGameSession()

    const view = $derived(gameSession.gameEnd)
</script>

{#if gameSession.gameCall || !view}
    <div class="called">
        <CalledGameEnding />
    </div>
{:else}
    <div class="band">
        <span class="winner">{gameSession.winnerLine}</span>
        {#if view.round !== undefined}
            <span class="after">Game over after round {view.round}</span>
        {/if}
    </div>
    <ol class="ranking" aria-label="Final VP">
        {#each view.ranking as row (row.playerId)}
            <li class:winner={row.winner}>
                <span class="place">{row.place}</span>
                <SeatChip playerId={row.playerId} />
                <span class="name">{gameSession.getPlayerName(row.playerId)}</span>
                <b>{row.vp}</b><small>VP</small>
            </li>
        {/each}
    </ol>
{/if}

<style>
    .band {
        display: flex;
        flex-wrap: wrap;
        gap: 4px 12px;
        align-items: baseline;
        justify-content: space-between;
        min-height: 36px;
        padding: 7px 12px;
        background: var(--cm-band);
        color: var(--cm-on-band);
    }

    .winner {
        font-size: 16px;
        font-weight: 700;
    }

    .after {
        font-size: 13px;
        font-style: italic;
        font-weight: 600;
    }

    .ranking {
        display: flex;
        flex-wrap: wrap;
        gap: 6px;
        margin: 0;
        padding: 8px 10px;
        list-style: none;
    }

    .ranking li {
        display: flex;
        flex: 1 1 150px;
        gap: 8px;
        align-items: center;
        min-width: 0;
        max-width: 280px;
        padding: 5px 10px;
        border: 1px solid var(--cm-line);
        border-radius: 8px;
        background: var(--cm-panel);
    }

    .ranking li.winner {
        border: 2px solid var(--cm-ink);
    }

    .place {
        color: var(--cm-muted);
        font-weight: 700;
    }

    .name {
        flex: 1;
        min-width: 0;
        overflow: hidden;
        font-weight: 650;
        text-overflow: ellipsis;
        white-space: nowrap;
    }

    b {
        font-size: 18px;
        font-weight: 800;
        font-variant-numeric: tabular-nums;
    }

    small {
        margin-left: -4px;
        color: var(--cm-muted);
        font-size: 12px;
        font-weight: 600;
    }

    .called {
        padding: 8px 12px;
    }

    /* On a phone the band takes two lines and the ranking runs two across. */
    @media (width < 40rem) {
        .band {
            flex-direction: column;
            gap: 2px;
        }

        .ranking {
            padding: 6px 8px;
        }

        .ranking li {
            flex-basis: calc(50% - 3px);
            gap: 5px;
            max-width: none;
            min-height: 34px;
            padding: 4px 7px;
        }

        b {
            font-size: 16px;
        }

        small {
            margin-left: -2px;
            font-size: 11px;
        }
    }
</style>
