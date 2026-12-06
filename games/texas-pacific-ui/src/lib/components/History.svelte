<script lang="ts">
    import { SvelteMap } from 'svelte/reactivity'
    import { getGameSession } from '$lib/model/sessionContext.svelte.js'
    import { historyRounds, type HistoryRound } from '$lib/utils/history.js'

    const gameSession = getGameSession()

    // The rounds newest first, each round's lines in the order they were played.
    const rounds = $derived(
        historyRounds(
            gameSession.actions.toSorted((a, b) => (a.index ?? 0) - (b.index ?? 0)),
            (playerId) => gameSession.getPlayerName(playerId)
        ).toReversed()
    )
    const latest = $derived(rounds[0]?.round ?? 0)

    // A round opened or closed by hand; otherwise the latest two are open.
    const toggled = new SvelteMap<number, boolean>()

    function isOpen(round: HistoryRound): boolean {
        return toggled.get(round.round) ?? round.round >= latest - 1
    }

    function toggle(round: HistoryRound) {
        toggled.set(round.round, !isOpen(round))
    }

    // A closed round still shows what its General Dividends paid.
    function summary(round: HistoryRound): string | undefined {
        return round.lines.find((line) => line.text.startsWith('General Dividends'))?.text
    }
</script>

<div class="history" data-testid="history">
    {#each rounds as round (round.round)}
        {@const open = isOpen(round)}
        {@const closedLine = open ? undefined : summary(round)}
        <section class="round" aria-label={`Round ${round.round}`}>
            <button type="button" class="head" aria-expanded={open} onclick={() => toggle(round)}>
                <span>Round {round.round}</span>
                <span class="arrow" aria-hidden="true">{open ? '▾' : '▸'}</span>
            </button>
            {#if open}
                <ol class="lines">
                    {#each round.lines as line (line.key)}
                        <li class="line {line.kind}">{line.text}</li>
                    {/each}
                </ol>
            {:else if closedLine}
                <p class="closed">{closedLine}</p>
            {/if}
        </section>
    {/each}
</div>

<style>
    .history {
        display: flex;
        flex-direction: column;
        padding: 0 2px 10px;
        color: var(--tp-ink);
        font-size: 13.5px;
        line-height: 1.45;
        text-align: left;
    }

    /* The round's heading: a press opens or closes it. */
    .head {
        display: flex;
        align-items: center;
        justify-content: space-between;
        width: 100%;
        min-height: 28px;
        margin-top: 6px;
        padding: 0 2px;
        border-bottom: 1px solid var(--tp-line);
        color: var(--tp-muted);
        font-size: 12.5px;
        font-weight: 800;
        letter-spacing: 0.07em;
        text-transform: uppercase;
        cursor: pointer;
    }

    .arrow {
        font-size: 11px;
    }

    .lines {
        margin: 2px 0 0;
        padding: 0;
        list-style: none;
    }

    .line {
        padding: 1px 4px 1px 9px;
        border-left: 3px solid transparent;
        overflow-wrap: anywhere;
    }

    /* What the whole table shares: General Dividends, Go West, the T&P opening, the end. */
    .line.event,
    .line.end {
        border-left-color: var(--tp-event-mark);
        background: var(--tp-event-fill);
    }

    .line.end {
        font-weight: 700;
    }

    .closed {
        margin: 2px 0 0;
        padding: 1px 4px 1px 2px;
        color: var(--tp-muted);
        overflow-wrap: anywhere;
    }

    /* A heading is a tap target on a phone. */
    @media (max-width: 639px) {
        .head {
            min-height: 34px;
        }
    }
</style>
