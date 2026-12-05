<script lang="ts">
    import { getGameSession } from '$lib/model/sessionContext.svelte.js'
    import { RAILROAD_STYLE, districtName } from '$lib/utils/style.js'
    import ValueBadge from './ValueBadge.svelte'

    const gameSession = getGameSession()

    const position = $derived(
        gameSession.fillingPosition === undefined ? undefined : gameSession.fillingPosition + 1
    )
</script>

<!-- One band with the prompt, then one row of choices. -->
<div class="panel">
    {#if gameSession.choosingFirstRailroad}
        <div class="band">Choose the first railroad</div>
        <div class="row">
            {#each gameSession.firstRailroadChoices as railroadId (railroadId)}
                {@const style = RAILROAD_STYLE[railroadId]}
                <button
                    type="button"
                    class="btn fill pick"
                    style:--fill={style.fill}
                    style:--on-fill={style.text}
                    disabled={!gameSession.canAct}
                    onclick={() => gameSession.chooseFirstRailroad(railroadId)}>{style.name}</button
                >
            {/each}
        </div>
    {:else if gameSession.placingClaim}
        <div class="band">Place a claim{position ? ` · position ${position}` : ''}</div>
        <div class="row">
            {#each gameSession.claimChoices as choice (choice.districtId)}
                <button
                    type="button"
                    class="btn pick"
                    aria-label="{districtName(choice.districtId)}, {choice.count}"
                    disabled={!gameSession.canAct}
                    onclick={() => gameSession.placeClaim(choice.districtId)}
                >
                    <ValueBadge value={choice.value} small />
                    <span>{districtName(choice.districtId)}</span>
                    <span class="count">{choice.count}</span>
                </button>
            {/each}
        </div>
    {:else if gameSession.choosingAction}
        <div class="band">Choose an action</div>
    {/if}
</div>

<style>
    .panel {
        display: flex;
        flex-direction: column;
    }

    .band {
        display: flex;
        flex-wrap: wrap;
        gap: 4px 12px;
        align-items: baseline;
        min-height: 36px;
        padding: 7px 12px;
        background: var(--cm-band);
        color: var(--cm-on-band);
        font-size: 16px;
        font-weight: 700;
    }

    .row {
        display: flex;
        flex-wrap: wrap;
        gap: 6px;
        align-items: center;
        padding: 8px 12px;
    }

    .btn {
        display: inline-flex;
        gap: 6px;
        align-items: center;
        min-height: 36px;
        padding: 3px 10px;
        border: 1.6px solid var(--cm-ink);
        border-radius: 7px;
        background: var(--cm-panel);
        color: var(--cm-ink);
        font-size: 13px;
        font-weight: 600;
        white-space: nowrap;
    }

    .btn.fill {
        background: var(--fill);
        color: var(--on-fill);
    }

    /* Gold marks what the player may choose. */
    .btn.pick {
        border: 2.5px solid var(--cm-gold);
        box-shadow: 0 0 0 2px var(--cm-gold-fill) inset;
    }

    .btn.fill.pick {
        box-shadow: none;
    }

    .btn:disabled {
        cursor: default;
    }

    .count {
        font-weight: 800;
    }

    @media (width < 40rem) {
        .band {
            padding: 6px 10px;
            font-size: 15px;
        }

        .row {
            padding: 8px 10px;
        }

        .btn {
            padding: 3px 7px;
            font-size: 12.5px;
        }
    }
</style>
