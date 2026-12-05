<script lang="ts">
    import { getGameSession } from '$lib/model/sessionContext.svelte.js'
    import { SaleParty } from '@tabletop/southern-pacific'
    import { describeAction } from '$lib/utils/describeAction.js'
    import { viewedStep } from '$lib/utils/history.js'

    const gameSession = getGameSession()

    // In History View: what the step on show did, read from its actions.
    const lines = $derived(
        viewedStep(gameSession.actions.toSorted((a, b) => (a.index ?? 0) - (b.index ?? 0))).flatMap(
            (action) =>
                describeAction(action, {
                    name: (playerId) => gameSession.getPlayerName(playerId),
                    counteredBy:
                        gameSession.gameState.sale?.awaiting === SaleParty.Buyer
                            ? SaleParty.Seller
                            : SaleParty.Buyer
                })
        )
    )
</script>

<div class="step" aria-label="This step">
    {#each lines as line, index (index)}
        <span>{line.text}</span>
    {/each}
</div>

<style>
    .step {
        display: flex;
        flex-direction: column;
        gap: 2px;
        min-width: 0;
        font-size: 14px;
    }

    span {
        overflow-wrap: anywhere;
    }
</style>
