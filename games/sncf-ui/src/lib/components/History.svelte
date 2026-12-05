<script lang="ts">
    import { SvelteMap } from 'svelte/reactivity'
    import { getGameSession } from '$lib/model/sessionContext.svelte.js'
    import { OPEN_ROUNDS, historyRounds, roundSummary, setupLines } from '$lib/utils/history.js'
    import HistoryLine from './HistoryLine.svelte'

    const gameSession = getGameSession()

    // `actions` follows the displayed state, so in History View the list ends at the step shown.
    const rounds = $derived(
        historyRounds(gameSession.actions, gameSession.board, (playerId) =>
            gameSession.getPlayerName(playerId)
        ).toReversed()
    )
    const latest = $derived(rounds[0]?.round ?? 0)
    const setup = $derived(setupLines(gameSession.board))

    // A round the player opened or closed by hand; otherwise the latest three are open.
    const toggled = new SvelteMap<string, boolean>()
    function isOpen(key: string, round: number): boolean {
        return toggled.get(key) ?? round > latest - OPEN_ROUNDS
    }
    function toggle(key: string, round: number) {
        toggled.set(key, !isOpen(key, round))
    }
</script>

<!-- The latest round first, its turns in the order played; older rounds fold to a count of builds
     and trades; setup at the foot. -->
<div class="history" role="region" aria-label="Game history">
    {#each rounds as round (round.round)}
        {@const key = `round-${round.round}`}
        {@const open = isOpen(key, round.round)}
        <section class="round">
            <h3>
                <button
                    type="button"
                    class="heading"
                    aria-expanded={open}
                    onclick={() => toggle(key, round.round)}
                >
                    <span>Round {round.round}</span>
                    <span class="chevron" aria-hidden="true">{open ? '▾' : '▸'}</span>
                </button>
            </h3>
            {#if open}
                <ol class="lines">
                    {#each round.lines as line (line.key)}
                        <li class:gain={line.gained}><HistoryLine {line} /></li>
                    {/each}
                </ol>
            {:else}
                <p class="summary">{roundSummary(round)}</p>
            {/if}
        </section>
    {/each}
    <section class="round">
        <h3>
            <button
                type="button"
                class="heading"
                aria-expanded={isOpen('setup', latest)}
                onclick={() => toggle('setup', latest)}
            >
                <span>Setup</span>
                <span class="chevron" aria-hidden="true">{isOpen('setup', latest) ? '▾' : '▸'}</span
                >
            </button>
        </h3>
        {#if isOpen('setup', latest)}
            <ol class="lines setup">
                {#each setup as line (line)}
                    <li>{line}</li>
                {/each}
            </ol>
        {/if}
    </section>
</div>

<style>
    .history {
        display: flex;
        flex-direction: column;
        gap: 12px;
        height: 100%;
        min-height: 300px;
        overflow-y: auto;
        padding: 4px 2px;
        color: var(--sn-ink);
        text-align: left;
    }

    h3 {
        margin: 0;
    }

    .heading {
        display: flex;
        align-items: center;
        justify-content: space-between;
        width: 100%;
        min-height: 30px;
        padding: 0 2px 3px;
        border-bottom: 2px solid var(--sn-line);
        color: var(--sn-ink);
        font-size: 13px;
        font-weight: 800;
        letter-spacing: 0.1em;
        text-transform: uppercase;
        cursor: pointer;
    }

    .chevron {
        color: var(--sn-muted);
        font-size: 11px;
    }

    .lines {
        display: flex;
        flex-direction: column;
        gap: 2px;
        margin: 4px 0 0;
        padding: 0;
        list-style: none;
    }

    .lines li {
        padding: 3px 8px 3px 11px;
        font-size: 14px;
        line-height: 1.35;
    }

    /* A turn in which a city gained points. */
    .lines li.gain {
        border-left: 3px solid var(--sn-muted);
        background: var(--sn-hover-tint);
        padding-left: 8px;
    }

    .setup li {
        color: var(--sn-muted);
    }

    .summary {
        margin: 4px 0 0;
        padding: 0 2px;
        color: var(--sn-muted);
        font-size: 14px;
    }
</style>
