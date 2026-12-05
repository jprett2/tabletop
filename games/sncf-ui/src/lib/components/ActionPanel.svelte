<script lang="ts">
    import type { RailroadId } from '@tabletop/sncf'
    import { getGameSession } from '$lib/model/sessionContext.svelte.js'
    import { RAILROAD_STYLE, railroadName } from '$lib/utils/style.js'

    const gameSession = getGameSession()

    const buildingStyle = $derived(
        gameSession.buildingRailroadId ? RAILROAD_STYLE[gameSession.buildingRailroadId] : undefined
    )

    const startStyle = $derived(
        gameSession.startPick ? RAILROAD_STYLE[gameSession.startPick] : undefined
    )

    // What the last track gained, at the band's right: "Montpellier +2 · Black 7".
    const gained = $derived.by(() => {
        const track = gameSession.lastTrack
        const railroadId = gameSession.buildingRailroadId
        if (!track || track.pointsGained === 0 || !railroadId) return undefined
        const city = gameSession.board.cityIn(track.hexId)
        if (!city) return undefined
        return `${city.name} +${track.pointsGained} · ${railroadName(railroadId)} ${track.railroadPoints}`
    })
</script>

{#snippet cube(railroadId: RailroadId)}
    <span class="cube" style:--fill={RAILROAD_STYLE[railroadId].fill} aria-hidden="true"></span>
{/snippet}

<!-- One band with the prompt, then one row of choices. -->
<div class="panel">
    {#if gameSession.building && buildingStyle}
        <div class="band" style:--band={buildingStyle.fill} style:--on-band={buildingStyle.text}>
            <span>{buildingStyle.name} · Place track ({gameSession.trackLeft ?? 0} left)</span>
            {#if gained}<span class="aside">{gained}</span>{/if}
        </div>
        <div class="row">
            {#if gameSession.canEndBuild}
                <button
                    type="button"
                    class="btn"
                    disabled={!gameSession.canAct}
                    onclick={() => gameSession.endBuild()}>End build</button
                >
            {/if}
            <span class="hint">Pick a ringed hex</span>
        </div>
    {:else if gameSession.starting && startStyle}
        <div class="band" style:--band={startStyle.fill} style:--on-band={startStyle.text}>
            <span>{startStyle.name} · Start in a ringed city</span>
        </div>
        <div class="row">
            <span class="hint">Pick a ringed city</span>
        </div>
    {:else if gameSession.buying && gameSession.soldRailroadId}
        <div class="band">
            <span
                >Sold {@render cube(gameSession.soldRailroadId)}{railroadName(
                    gameSession.soldRailroadId
                )} · Buy 1 or 2</span
            >
        </div>
        <div class="row">
            {#each gameSession.buyChoices as choice (choice.railroadId)}
                {@const style = RAILROAD_STYLE[choice.railroadId]}
                {#if choice.one}
                    <span
                        class="split"
                        role="group"
                        aria-label={style.name}
                        style:--fill={style.fill}
                        style:--on-fill={style.text}
                    >
                        <span class="split-name" aria-hidden="true">{style.name}</span>
                        <button
                            type="button"
                            class="split-btn"
                            aria-label="{style.name} 1"
                            disabled={!gameSession.canAct}
                            onclick={() => gameSession.buyShares(choice.railroadId, 1)}>1</button
                        >
                        {#if choice.two}
                            <button
                                type="button"
                                class="split-btn"
                                aria-label="{style.name} 2"
                                disabled={!gameSession.canAct}
                                onclick={() => gameSession.buyShares(choice.railroadId, 2)}
                                >2</button
                            >
                        {/if}
                    </span>
                {:else}
                    <button type="button" class="btn off" disabled>
                        {@render cube(choice.railroadId)}{style.name}
                    </button>
                {/if}
            {/each}
        </div>
    {:else}
        <div class="band">{gameSession.choicePrompt}</div>
        <div class="row groups">
            {#if gameSession.startChoices.length > 0}
                <div class="group" role="group" aria-label="Start">
                    <span class="group-label" aria-hidden="true">Start</span>
                    <div class="choices">
                        {#each gameSession.startChoices as railroadId (railroadId)}
                            {@const style = RAILROAD_STYLE[railroadId]}
                            <button
                                type="button"
                                class="btn fill"
                                style:--fill={style.fill}
                                style:--on-fill={style.text}
                                disabled={!gameSession.canAct}
                                onclick={() => gameSession.pickStart(railroadId)}
                                >{style.name}</button
                            >
                        {/each}
                    </div>
                </div>
            {/if}
            {#if gameSession.buildChoices.length > 0}
                <div class="group" role="group" aria-label="Build">
                    <span class="group-label" aria-hidden="true">Build</span>
                    <div class="choices">
                        {#each gameSession.buildChoices as railroadId (railroadId)}
                            {@const style = RAILROAD_STYLE[railroadId]}
                            <button
                                type="button"
                                class="btn fill"
                                style:--fill={style.fill}
                                style:--on-fill={style.text}
                                disabled={!gameSession.canAct}
                                onclick={() => gameSession.chooseBuild(railroadId)}
                                >{style.name}</button
                            >
                        {/each}
                    </div>
                </div>
            {/if}
            {#if gameSession.sellChoices.length > 0}
                <div class="group" role="group" aria-label="Sell one">
                    <span class="group-label" aria-hidden="true">Sell one</span>
                    <div class="choices">
                        {#each gameSession.sellChoices as choice (choice.railroadId)}
                            <button
                                type="button"
                                class="btn"
                                class:off={!choice.sellable}
                                aria-label="{railroadName(choice.railroadId)} {choice.count}"
                                disabled={!gameSession.canAct || !choice.sellable}
                                onclick={() => gameSession.sellShare(choice.railroadId)}
                            >
                                {@render cube(choice.railroadId)}{railroadName(choice.railroadId)}
                                <span class="count">{choice.count}</span>
                            </button>
                        {/each}
                    </div>
                </div>
            {/if}
        </div>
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
        background: var(--band, var(--sn-band));
        color: var(--on-band, var(--sn-on-band));
        font-size: 16px;
        font-weight: 700;
    }

    /* What the last track gained, at the band's right. */
    .aside {
        margin-left: auto;
        font-size: 14px;
        font-weight: 600;
    }

    .band .cube {
        margin: 0 4px 0 2px;
        border-color: var(--sn-on-band);
    }

    .row {
        display: flex;
        flex-wrap: wrap;
        gap: 8px;
        align-items: center;
        min-height: 54px;
        padding: 9px 12px;
    }

    .hint {
        color: var(--sn-muted);
        font-style: italic;
    }

    /* The action choice: "Start" (Germany), "Build" and "Sell one", side by side, each with its
       label first. */
    .groups {
        flex-wrap: nowrap;
        gap: 12px;
    }

    .group {
        display: flex;
        gap: 6px;
        align-items: center;
        min-width: 0;
    }

    .group + .group {
        padding-left: 12px;
        border-left: 1px solid var(--sn-line);
    }

    .choices {
        display: flex;
        flex-wrap: wrap;
        gap: 6px;
    }

    .group-label {
        margin-right: 2px;
        color: var(--sn-muted);
        font-size: 12px;
        font-weight: 800;
        letter-spacing: 0.08em;
        text-transform: uppercase;
        white-space: nowrap;
    }

    .btn {
        display: inline-flex;
        gap: 6px;
        align-items: center;
        min-height: 36px;
        padding: 3px 12px;
        border: 1.6px solid var(--sn-ink);
        border-radius: 7px;
        background: var(--sn-panel);
        color: var(--sn-ink);
        font-size: 14px;
        font-weight: 600;
        white-space: nowrap;
    }

    .btn.fill {
        justify-content: center;
        min-width: 60px;
        border-color: rgb(0 0 0 / 35%);
        background: var(--fill);
        color: var(--on-fill);
    }

    .btn:disabled {
        cursor: default;
    }

    /* A choice the turn may not take: greyed, with no reason given. */
    .btn.off {
        border-color: var(--sn-disabled-line);
        background: var(--sn-disabled-fill);
        color: var(--sn-disabled);
    }

    .count {
        font-weight: 800;
    }

    .cube {
        display: inline-block;
        flex: none;
        width: 11px;
        height: 11px;
        border: 1px solid var(--sn-ink);
        border-radius: 2px;
        background: var(--fill);
    }

    /* A railroad in the buy row: its name in its colour, then "1" and "2" halves. */
    .split {
        display: inline-flex;
        align-items: stretch;
        min-height: 36px;
        overflow: hidden;
        border: 1.6px solid rgb(0 0 0 / 35%);
        border-radius: 7px;
        background: var(--fill);
        color: var(--on-fill);
        font-size: 14px;
        font-weight: 700;
    }

    .split-name {
        display: flex;
        align-items: center;
        padding: 0 10px;
        white-space: nowrap;
    }

    .split-btn {
        display: grid;
        place-items: center;
        min-width: 38px;
        border-left: 1.6px solid rgb(0 0 0 / 35%);
        background: var(--sn-panel);
        color: var(--sn-ink);
        font-size: 16px;
        font-weight: 800;
    }

    .split-btn:disabled {
        cursor: default;
    }

    /* Where both groups do not fit on one line (a game column under about 68rem), the second group
       takes a line of its own. */
    @container (width < 68rem) {
        .groups {
            flex-wrap: wrap;
            row-gap: 8px;
        }

        .group + .group {
            padding-left: 0;
            border-left: none;
        }
    }

    /* On a phone the groups stack, each label over its buttons. */
    @media (width < 40rem) {
        .band {
            padding: 6px 10px;
            font-size: 15px;
        }

        .aside {
            width: 100%;
            margin-left: 0;
        }

        .row {
            padding: 8px 10px;
        }

        .groups {
            flex-direction: column;
            align-items: stretch;
        }

        .group {
            flex-direction: column;
            align-items: flex-start;
        }

        .group + .group {
            padding-top: 8px;
            padding-left: 0;
            border-top: 1px solid var(--sn-line);
            border-left: none;
        }

        .btn,
        .split {
            min-height: 38px;
            font-size: 15px;
        }
    }
</style>
