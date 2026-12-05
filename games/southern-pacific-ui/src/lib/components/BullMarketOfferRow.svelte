<script lang="ts">
    import { getGameSession } from '$lib/model/sessionContext.svelte.js'
    import { railroadShortName } from '$lib/utils/mapNames.js'
    import ActionButton from './ActionButton.svelte'

    const gameSession = getGameSession()
</script>

<!-- One button per railroad with a share to offer, in its colour, then Pass. -->
{#each gameSession.bullMarketOffers as railroadId (railroadId)}
    <ActionButton
        {railroadId}
        onclick={() => gameSession.offerBullShare(railroadId)}
        disabled={!gameSession.canAct}
    >
        {railroadShortName(railroadId)}
        <span class="unsold">{gameSession.gameState.unsoldShares(railroadId)} unsold</span>
    </ActionButton>
{/each}
<ActionButton onclick={() => gameSession.passOffer()} disabled={!gameSession.canAct}
    >Pass</ActionButton
>

<style>
    .unsold {
        font-size: 12px;
        font-weight: 500;
    }
</style>
