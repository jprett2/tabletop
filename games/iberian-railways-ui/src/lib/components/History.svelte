<script lang="ts">
    import { SvelteSet } from 'svelte/reactivity'
    import { getGameSession } from '$lib/model/sessionContext.svelte.js'
    import { lineText, type HistoryTurnGroup } from '$lib/utils/history.js'
    import { turnHeading } from '$lib/utils/wording.js'

    // Turns newest first, each a seat's turn of a numbered turn of the table, its lines in the
    // order they happened. The three newest are open; an older one shows its main line and opens
    // when its heading is pressed.
    const gameSession = getGameSession()

    const OPEN_TURNS = 3

    const opened = new SvelteSet<string>()

    function heading(turn: HistoryTurnGroup): string {
        return turnHeading(
            turn.round,
            turn.playerId ? gameSession.getPlayerName(turn.playerId) : undefined
        )
    }

    // The line that says most about the turn: its build or purchase, else its first.
    function mainLine(turn: HistoryTurnGroup) {
        return turn.lines.filter((line) => line.kind === 'action').at(1) ?? turn.lines[0]
    }
</script>

<div class="history" data-history>
    {#each gameSession.historyGroups as turn, index (turn.key)}
        {@const open = index < OPEN_TURNS || opened.has(turn.key)}
        {@const main = mainLine(turn)}
        <section class="turn" aria-label={heading(turn)}>
            {#if index < OPEN_TURNS}
                <h3 class="heading">{heading(turn)}</h3>
            {:else}
                <button
                    type="button"
                    class="heading fold"
                    aria-expanded={open}
                    onclick={() =>
                        opened.has(turn.key) ? opened.delete(turn.key) : opened.add(turn.key)}
                    >{heading(turn)}</button
                >
            {/if}
            <ol class="lines">
                {#if open}
                    {#each turn.lines as line (line.key)}
                        <li class="line {line.kind}" data-line={line.kind}>{lineText(line)}</li>
                    {/each}
                {:else if main}
                    <li class="line {main.kind}" data-line={main.kind}>{lineText(main)}</li>
                {/if}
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

    .heading {
        margin: 0 0 2px;
        color: var(--br-muted);
        font-size: 11px;
        font-weight: 700;
        letter-spacing: 0.08em;
        text-transform: uppercase;
    }

    .fold {
        display: block;
        min-height: 34px;
        padding: 0;
        border: none;
        background: none;
        text-align: left;
        cursor: pointer;
    }

    .lines {
        display: flex;
        flex-direction: column;
        gap: 2px;
        margin: 0;
        padding: 0 0 0 8px;
        border-left: 2px solid var(--br-line);
        list-style: none;
    }

    .line.card,
    .line.income,
    .line.pay-off {
        color: var(--br-muted);
    }

    .line.out,
    .line.end {
        font-weight: 700;
    }
</style>
