<script lang="ts">
    import { getGameSession } from '$lib/model/sessionContext.svelte.js'
    import { LineStyle } from '$lib/utils/describeAction.js'
    import {
        historyRounds,
        roundHeading,
        roundSummary,
        type HistoryLine
    } from '$lib/utils/history.js'

    const gameSession = getGameSession()

    // Newest round first; each round's lines as play went.
    const rounds = $derived(
        historyRounds(
            gameSession.actions.toSorted((a, b) => (a.index ?? 0) - (b.index ?? 0)),
            {
                name: (playerId) => gameSession.getPlayerName(playerId),
                startPlayerId: gameSession.gameState.startPlayerId
            }
        )
    )

    // The action behind the state on show, in History View.
    const shownActionId = $derived(
        gameSession.isViewingHistory ? gameSession.currentAction?.id : undefined
    )

    // The two latest rounds open; older ones folded to one line, a press away.
    const OPEN_ROUNDS = 2
</script>

{#snippet lines(entries: HistoryLine[])}
    <ul class="lines">
        {#each entries as line (line.key)}
            <li
                class:shaded={line.style === LineStyle.Shaded}
                class:bargain={line.style === LineStyle.Bargain}
                class:shown={line.actionId !== '' && line.actionId === shownActionId}
            >
                {line.text}
            </li>
        {/each}
    </ul>
{/snippet}

<div class="history">
    {#each rounds as round, index (round.round)}
        <details class="round" open={index < OPEN_ROUNDS}>
            <summary>
                <span class="heading">{roundHeading(round.round)}</span>
                {#if index >= OPEN_ROUNDS}
                    <span class="summary">{roundSummary(round)}</span>
                {/if}
            </summary>
            {@render lines(round.lines)}
            {#if round.bullMarket.length > 0}
                <h4 class="sub">BULL MARKET</h4>
                {@render lines(round.bullMarket)}
            {/if}
        </details>
    {/each}
</div>

<style>
    .history {
        display: flex;
        flex-direction: column;
        gap: 10px;
        padding-bottom: 8px;
        color: var(--sp-ink);
        font-size: 13px;
    }

    summary {
        display: flex;
        gap: 8px;
        align-items: baseline;
        min-height: 26px;
        padding: 2px 0;
        cursor: pointer;
    }

    .heading,
    .sub {
        color: var(--sp-muted);
        font-size: 12px;
        font-weight: 800;
        letter-spacing: 0.1em;
    }

    .summary {
        color: var(--sp-muted);
    }

    .sub {
        margin: 6px 0 2px;
    }

    .lines {
        margin: 0;
        padding: 0;
        list-style: none;
    }

    .lines li {
        padding: 2px 10px;
        border-radius: 4px;
        line-height: 1.35;
    }

    .shaded {
        background: var(--sp-hairline);
    }

    .bargain {
        font-style: italic;
    }

    /* The line behind the state on show, in History View. */
    .shown {
        box-shadow: inset 3px 0 0 var(--sp-ink);
        font-weight: 600;
    }

    /* A heading is a tap target on a phone. */
    @media (width < 40rem) {
        summary {
            min-height: 34px;
            align-items: center;
        }
    }
</style>
