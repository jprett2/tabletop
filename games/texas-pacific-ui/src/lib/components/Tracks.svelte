<script lang="ts">
    import { ROUNDS } from '@tabletop/texas-pacific'
    import { getGameSession } from '$lib/model/sessionContext.svelte.js'
    import { progressView } from '$lib/utils/progress.js'
    import DecisionTrack from './DecisionTrack.svelte'
    import RanchIcon from './RanchIcon.svelte'

    // The tracks: the Decisions (the map frame's bottom-left panel), the progress line, the round
    // track and the ranches left (its top-right panel), or all of it in one block on a phone.
    let { part }: { part: 'decisions' | 'progress' | 'block' } = $props()

    const gameSession = getGameSession()

    const progress = $derived(progressView(gameSession.gameState))
    const ranchesOnMap = $derived(gameSession.gameState.ranchesOnMap.length)

    // A staged Decision shows its marker in the box it moves to.
    const decisions = $derived(
        gameSession.decisions.map((view) => ({
            ...view,
            shown: view.decision === gameSession.stagedDecision ? view.marker + 1 : view.marker
        }))
    )
</script>

{#snippet decisionRows()}
    {#each decisions as view (view.decision)}
        <div
            class="decision"
            role="img"
            aria-label="{view.decision}, {view.shown === view.end
                ? 'at End'
                : `${view.shown} of ${view.end}`}"
        >
            <span class="name">{view.decision}</span>
            <DecisionTrack marker={view.shown} end={view.end} />
        </div>
    {/each}
{/snippet}

{#snippet progressRows()}
    <p class="line">{progress.line}</p>
    <div class="rounds" role="img" aria-label="Round {progress.round} of {ROUNDS}">
        {#each { length: ROUNDS }, index (index)}
            <i class:past={index + 1 < progress.round} class:on={index + 1 === progress.round}
                >{index + 1}</i
            >
        {/each}
    </div>
    <div class="ranches">
        <RanchIcon size={15} />
        <span>Ranches on the map</span>
        <b>{ranchesOnMap}</b>
    </div>
{/snippet}

{#if part === 'decisions'}
    <section class="panel decisions-panel" aria-label="Decisions">
        <h3 class="title">Decisions</h3>
        {@render decisionRows()}
    </section>
{:else if part === 'progress'}
    <section class="panel progress-panel" aria-label="Progress">
        {@render progressRows()}
    </section>
{:else}
    <section class="panel block" aria-label="Tracks">
        {@render progressRows()}
        <div class="rows">{@render decisionRows()}</div>
    </section>
{/if}

<style>
    .panel {
        border: 1px solid var(--tp-line);
        border-radius: var(--tp-radius);
        background: var(--tp-panel);
        color: var(--tp-ink);
        font-size: 12px;
    }

    .decisions-panel {
        width: 196px;
        padding: 6px 9px;
    }

    .progress-panel {
        width: 212px;
        padding: 6px 9px;
    }

    .block {
        padding: 8px 10px;
    }

    .title {
        margin-bottom: 2px;
        color: var(--tp-ink);
        font-size: 12px;
        font-weight: 800;
        letter-spacing: 0.09em;
        text-transform: uppercase;
    }

    .decision {
        display: grid;
        grid-template-columns: 42px 1fr;
        align-items: center;
        height: 22px;
        font-weight: 600;
    }

    .rows {
        margin: 2px 0 4px;
    }

    .line {
        margin-bottom: 4px;
        font-size: 12.5px;
        font-weight: 700;
        line-height: 1.3;
    }

    .rounds {
        display: flex;
        gap: 2px;
        margin: 2px 0 5px;
    }

    .rounds i {
        display: grid;
        width: 21px;
        height: 18px;
        place-items: center;
        border: 1px solid var(--tp-box-line);
        border-radius: 3px;
        background: var(--tp-panel);
        color: var(--tp-muted);
        font-size: 10.5px;
        font-style: normal;
        font-weight: 700;
    }

    .rounds i.past {
        background: var(--tp-past-fill);
    }

    .rounds i.on {
        border-color: var(--tp-ink);
        background: var(--tp-ink);
        color: var(--tp-on-band);
    }

    .ranches {
        display: flex;
        gap: 6px;
        align-items: center;
        font-weight: 600;
    }

    .ranches b {
        margin-left: auto;
        font-size: 13px;
    }
</style>
