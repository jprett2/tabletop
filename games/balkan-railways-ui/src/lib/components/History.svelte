<script lang="ts">
    import { getGameSession } from '$lib/model/sessionContext.svelte.js'
    import { lineText } from '$lib/utils/history.js'
    import { roundHeading, roundsFolded } from '$lib/utils/wording.js'

    // Rounds newest first, each turn's lines in the order they happened, the turns newest first.
    // The three newest rounds are open; the older ones fold under one line that opens them.
    const gameSession = getGameSession()

    const OPEN_ROUNDS = 3

    let unfolded = $state(false)

    const rounds = $derived(gameSession.historyRounds)
    const open = $derived(rounds.slice(0, OPEN_ROUNDS))
    const older = $derived(rounds.slice(OPEN_ROUNDS))
    const shown = $derived(unfolded ? rounds : open)
</script>

<div class="history" data-history>
    {#if older.length > 0}
        <button
            type="button"
            class="fold"
            aria-expanded={unfolded}
            onclick={() => (unfolded = !unfolded)}
            >{roundsFolded(older[older.length - 1].round, older[0].round, unfolded)}</button
        >
    {/if}
    {#each shown as round (round.round)}
        <section class="round" aria-label={roundHeading(round.round)}>
            <h3 class="heading">{roundHeading(round.round)}</h3>
            <ol class="lines">
                {#each round.turns as turn (turn.key)}
                    {#each turn.lines as line (line.key)}
                        <li class="line {line.kind}" data-line={line.kind}>{lineText(line)}</li>
                    {/each}
                {/each}
            </ol>
        </section>
    {/each}
</div>

<style>
    .history {
        display: flex;
        flex-direction: column;
        gap: 8px;
        max-height: 100%;
        overflow-y: auto;
        color: var(--br-ink);
        font-size: 13px;
        line-height: 1.35;
        text-align: left;
    }

    .fold {
        align-self: flex-start;
        min-height: 34px;
        padding: 0 4px;
        color: var(--br-muted);
        font-weight: 600;
    }

    .fold:focus-visible {
        outline: 2px solid var(--br-ink);
        outline-offset: 2px;
    }

    .heading {
        margin: 0 0 3px;
        color: var(--br-ink);
        font-size: 12px;
        font-weight: 800;
        letter-spacing: 0.1em;
        text-transform: uppercase;
    }

    .lines {
        display: flex;
        flex-direction: column;
        gap: 1px;
        margin: 0;
        padding: 0;
        list-style: none;
    }

    .line {
        padding: 2px 8px;
        background: var(--br-panel);
        overflow-wrap: anywhere;
    }

    .line.income,
    .line.turn-end,
    .line.card {
        border-left: 3px solid var(--br-line);
        background: var(--br-hover-tint);
    }

    .line.route {
        background: var(--br-note);
    }

    .line.end {
        font-weight: 700;
    }
</style>
