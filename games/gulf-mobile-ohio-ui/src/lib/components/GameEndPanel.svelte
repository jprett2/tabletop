<script lang="ts">
    import { CalledGameEnding } from '@tabletop/frontend-components'
    import { endSlotKey, endTileKey } from '$lib/animators/motion.svelte.js'
    import { getGameSession } from '$lib/model/sessionContext.svelte.js'
    import Band from './Band.svelte'
    import SeatChip from './SeatChip.svelte'

    // The end of the game (Colorado Midland's GameEndPanel): the winner line in the band ("Tovah
    // wins", or "Tovah and Imre share the win") with "Game over after turn 31" at its right, then
    // every player ranked by final VP, the winners outlined. It does not say which end fired. A game
    // its players called shows the platform's own ending; were the end's record ever missing, the
    // band shows the winner line alone.
    const gameSession = getGameSession()

    const panel = $derived(gameSession.endPanel)
</script>

{#if panel.kind === 'called'}
    <div class="called">
        <CalledGameEnding />
    </div>
{:else if panel.kind === 'winner'}
    <Band>{gameSession.winnerLine}</Band>
{:else}
    <Band aside={`Game over after turn ${panel.end.turn}`}>{gameSession.winnerLine}</Band>
    <ol class="ranking" aria-label="Final VP">
        {#each panel.end.ranking as row, index (row.playerId)}
            <li
                class:winner={row.winner}
                {@attach gameSession.motion.target(endSlotKey(index))}
                {@attach gameSession.motion.target(endTileKey(row.playerId))}
            >
                <span class="place">{row.place}</span>
                <SeatChip playerId={row.playerId} />
                <span class="name" title={gameSession.getPlayerName(row.playerId)}
                    >{gameSession.getPlayerName(row.playerId)}</span
                >
                <span class="vp"><b>{row.vp}</b> <small>VP</small></span>
            </li>
        {/each}
    </ol>
{/if}

<style>
    .called {
        padding: 8px 12px;
    }

    .ranking {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
        gap: 8px;
        margin: 0;
        padding: 9px 12px 10px;
        list-style: none;
    }

    li {
        display: flex;
        gap: 8px;
        align-items: center;
        min-width: 0;
        min-height: 36px;
        padding: 2px 10px;
        border: 1px solid var(--gmo-line);
        border-radius: 7px;
        background: var(--gmo-panel);
    }

    li.winner {
        border: 2px solid var(--gmo-ink);
        padding: 1px 9px;
    }

    .place {
        flex: none;
        width: 12px;
        color: var(--gmo-muted);
        font-size: 13px;
        font-weight: 700;
    }

    .name {
        flex: 1;
        min-width: 0;
        overflow: hidden;
        font-size: 14px;
        font-weight: 700;
        text-overflow: ellipsis;
        white-space: nowrap;
    }

    .vp {
        flex: none;
        font-variant-numeric: tabular-nums;
    }

    .vp b {
        font-size: 18px;
        font-weight: 800;
    }

    .vp small {
        color: var(--gmo-muted);
        font-size: 12px;
        font-weight: 700;
    }

    /* On a phone two tiles a row. */
    @media (width < 40rem) {
        .ranking {
            grid-template-columns: repeat(2, minmax(0, 1fr));
            gap: 6px;
            padding: 8px 10px;
        }

        li {
            gap: 6px;
            padding: 2px 7px;
        }

        li.winner {
            padding: 1px 6px;
        }
    }
</style>
