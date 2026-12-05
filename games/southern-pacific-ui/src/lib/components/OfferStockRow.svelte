<script lang="ts">
    import { getGameSession } from '$lib/model/sessionContext.svelte.js'
    import ActionButton from './ActionButton.svelte'

    const gameSession = getGameSession()
</script>

<!-- Offer a share, when the railroad has one unsold, then Skip. -->
{#if gameSession.mayOfferStock}
    <ActionButton onclick={() => gameSession.offerStock()} disabled={!gameSession.canAct}
        >Offer a share</ActionButton
    >
{/if}
<ActionButton onclick={() => gameSession.skipStep()} disabled={!gameSession.canAct}
    >Skip</ActionButton
>
