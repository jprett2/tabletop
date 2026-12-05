<script lang="ts">
    import type { RailroadId } from '@tabletop/gulf-mobile-ohio'
    import type { StagedAction } from '$lib/model/selection.js'
    import { getGameSession } from '$lib/model/sessionContext.svelte.js'
    import { COLOUR_STYLE } from '$lib/utils/style.js'
    import Band from './Band.svelte'

    const gameSession = getGameSession()

    // The band and the buttons name the actions the same way.
    const ACTION_NAMES: Readonly<Record<StagedAction, string>> = {
        charter: 'Charter a railroad',
        common: 'Auction a common share',
        presidential: 'Presidential expansion'
    }

    // The three actions that take a railroad, in the order the row shows them; Pass comes last.
    const ACTIONS: readonly StagedAction[] = ['charter', 'common', 'presidential']

    // A railroad's button is filled in its colour once it has one.
    function styleOf(railroadId: RailroadId) {
        const railroad = gameSession.gameState.railroads[railroadId]
        return railroad?.status === 'chartered' ? COLOUR_STYLE[railroad.colour] : undefined
    }
</script>

<!-- One band with the prompt, then one row of choices. -->
<div class="panel">
    {#if gameSession.forcedRailroadId}
        {@const railroadId = gameSession.forcedRailroadId}
        <Band>
            Choose an action
            <button
                type="button"
                class="gmo-btn pick in-band"
                disabled={!gameSession.canAct}
                onclick={() => gameSession.chooseRailroad(railroadId)}
                >Charter {gameSession.railroadName(railroadId)}</button
            >
        </Band>
    {:else if gameSession.stagedAction}
        <Band>{ACTION_NAMES[gameSession.stagedAction]}</Band>
        <div class="row">
            {#each gameSession.pickableRailroadIds as railroadId (railroadId)}
                {@const style = styleOf(railroadId)}
                <button
                    type="button"
                    class="gmo-btn pick"
                    class:fill={style !== undefined}
                    style:--fill={style?.fill}
                    style:--on-fill={style?.text}
                    aria-label={gameSession.railroadName(railroadId)}
                    disabled={!gameSession.canAct}
                    onclick={() => gameSession.chooseRailroad(railroadId)}
                    >{gameSession.railroadAbbreviation(railroadId)}</button
                >
            {/each}
        </div>
    {:else if gameSession.actionChoices}
        {@const choices = gameSession.actionChoices}
        <Band>Choose an action</Band>
        <div class="row">
            {#each ACTIONS as action (action)}
                <button
                    type="button"
                    class="gmo-btn"
                    disabled={!gameSession.canAct || !choices[action]}
                    onclick={() => gameSession.chooseAction(action)}>{ACTION_NAMES[action]}</button
                >
            {/each}
            <button
                type="button"
                class="gmo-btn"
                disabled={!gameSession.canAct || !choices.pass}
                onclick={() => gameSession.pass()}>Pass</button
            >
        </div>
    {/if}
</div>

<style>
    .panel {
        display: flex;
        flex-direction: column;
    }

    .row {
        display: flex;
        flex-wrap: wrap;
        gap: 6px;
        align-items: center;
        min-height: 52px;
        padding: 8px 12px;
    }

    /* The forced first action: its one button sits in the band. */
    .in-band {
        min-height: 32px;
        font-size: 14px;
    }

    @media (width < 40rem) {
        .row {
            padding: 8px 10px;
        }
    }
</style>
