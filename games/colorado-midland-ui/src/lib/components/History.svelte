<script lang="ts">
    import { SvelteMap } from 'svelte/reactivity'
    import { getGameSession } from '$lib/model/sessionContext.svelte.js'

    const gameSession = getGameSession()

    // The latest round first; inside a round, its lines as play went. The latest two rounds open
    // unfolded and the rest folded to their one-line sum; a press on a round's heading folds or
    // unfolds it.
    const rounds = $derived(gameSession.historyRounds.toReversed())
    const chosen = new SvelteMap<string, boolean>()

    function open(key: string, latest: boolean): boolean {
        return chosen.get(key) ?? latest
    }
</script>

<div class="history" role="region" aria-label="History">
    {#each rounds as round, index (round.key)}
        {@const unfolded = open(round.key, index < 2)}
        <section class="round">
            <button
                type="button"
                class="heading"
                aria-expanded={unfolded}
                onclick={() => chosen.set(round.key, !unfolded)}
            >
                <span>{round.title}</span>
                <span class="mark" aria-hidden="true">{unfolded ? '▾' : '▸'}</span>
            </button>
            {#if unfolded}
                <ul class="lines">
                    {#each round.lines as line (line.key)}
                        <li class:result={line.result}>{line.text}</li>
                    {/each}
                </ul>
            {:else if round.summary}
                <p class="summary">{round.summary}</p>
            {/if}
        </section>
    {/each}
</div>

<style>
    .history {
        display: flex;
        flex-direction: column;
        gap: 10px;
        padding: 2px 2px 10px;
        color: var(--cm-ink);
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
        border-bottom: 1px solid var(--cm-line);
        background: transparent;
        color: var(--cm-ink);
        font: inherit;
        font-size: 12.5px;
        font-weight: 800;
        letter-spacing: 0.08em;
        text-transform: uppercase;
        cursor: pointer;
    }

    .mark {
        color: var(--cm-muted);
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

    /* A round's scoring, closing and Replacement Order read as results: a quiet band with an
       ink edge. */
    .lines li.result {
        border-left: 2px solid var(--cm-ink);
        background: var(--cm-panel-quiet);
        padding-left: 10px;
    }

    .summary {
        margin: 4px 0 0;
        padding: 0 4px;
        color: var(--cm-muted);
    }

    /* A round's heading is a tap target on a phone. */
    @media (width < 40rem) {
        .heading {
            min-height: 34px;
        }
    }
</style>
