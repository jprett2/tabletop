<script lang="ts">
    import { getGameSession } from '$lib/model/sessionContext.svelte.js'
    import { railroadShortName } from '$lib/utils/mapNames.js'
    import ActionButton from './ActionButton.svelte'

    const gameSession = getGameSession()
</script>

<!-- One button per railroad with a share to offer, in its colour, then Pass. -->
<span class="offers">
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
</span>

<style>
    /* The buttons sit in the row itself, wrapping with it. */
    .offers {
        display: contents;
    }

    .unsold {
        font-size: 12px;
        font-weight: 500;
    }

    /* Under 64rem the column can be 320 px wide (beside the sidebar) or a phone's, where six
       railroads and Pass would take four lines: each button stacks its count under the railroad's
       initials, so they take two and the box keeps its one height. */
    @media (width < 64rem) {
        .offers :global(.action) {
            flex-direction: column;
            gap: 0;
            justify-content: center;
            padding: 3px 9px;
            line-height: 1.15;
        }

        .unsold {
            font-size: 11px;
        }
    }
</style>
