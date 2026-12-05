<script lang="ts">
    import { SvelteMap } from 'svelte/reactivity'
    import { getGameSession } from '$lib/model/sessionContext.svelte.js'

    // The History tab (Colorado Midland's History): the latest turn first, each under "TURN n ·
    // NAME", its lines as play went. The latest four turns open unfolded and the rest folded to
    // their build line; a press on a turn's heading folds or unfolds it.
    const gameSession = getGameSession()

    const turns = $derived(gameSession.historyTurns.toReversed())
    const chosen = new SvelteMap<string, boolean>()
    const OPEN_TURNS = 4

    function open(key: string, latest: boolean): boolean {
        return chosen.get(key) ?? latest
    }
</script>

<div class="history" role="region" aria-label="History">
    {#each turns as turn, index (turn.key)}
        {@const unfolded = open(turn.key, index < OPEN_TURNS)}
        <section class="turn">
            <button
                type="button"
                class="heading"
                aria-expanded={unfolded}
                onclick={() => chosen.set(turn.key, !unfolded)}
            >
                <span>{turn.title}</span>
                <span class="mark" aria-hidden="true">{unfolded ? '▾' : '▸'}</span>
            </button>
            {#if unfolded}
                <ul class="lines">
                    {#each turn.lines as line (line.key)}
                        <li class:result={line.result}>{line.text}</li>
                    {/each}
                </ul>
            {:else if turn.summary}
                <p class="summary">{turn.summary}</p>
            {/if}
        </section>
    {/each}
</div>

<style>
    .history {
        display: flex;
        flex-direction: column;
        gap: 10px;
        height: 100%;
        min-height: 300px;
        padding: 2px 2px 10px;
        overflow-y: auto;
        color: var(--gmo-ink);
        font-size: 13px;
        text-align: left;
    }

    .heading {
        display: flex;
        align-items: center;
        justify-content: space-between;
        width: 100%;
        min-height: 26px;
        padding: 0 2px 2px;
        border: 0;
        border-bottom: 1px solid var(--gmo-line);
        background: transparent;
        color: var(--gmo-ink);
        font: inherit;
        font-size: 12.5px;
        font-weight: 800;
        letter-spacing: 0.08em;
        text-transform: uppercase;
        cursor: pointer;
    }

    .mark {
        color: var(--gmo-muted);
        font-size: 11px;
    }

    .lines {
        display: flex;
        flex-direction: column;
        margin: 4px 0 0;
        padding: 0;
        list-style: none;
    }

    .lines li {
        padding: 2px 4px 2px 12px;
        line-height: 1.35;
    }

    /* Dividends and the end read as results: a quiet band with an ink edge, in bold. */
    .lines li.result {
        border-left: 2px solid var(--gmo-ink);
        background: var(--gmo-panel-quiet);
        font-weight: 700;
        padding-left: 10px;
    }

    .summary {
        margin: 4px 0 0;
        padding: 0 4px;
        color: var(--gmo-muted);
    }

    /* A turn's heading is a tap target on a phone. */
    @media (width < 40rem) {
        .heading {
            min-height: 34px;
        }
    }
</style>
