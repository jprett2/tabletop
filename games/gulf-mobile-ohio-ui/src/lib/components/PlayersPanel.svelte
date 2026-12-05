<script lang="ts">
    import { getGameSession } from '$lib/model/sessionContext.svelte.js'
    import PlayerCard from './PlayerCard.svelte'

    // The Players tab: a card per player in turn order.
    const gameSession = getGameSession()
</script>

<div class="players">
    {#each gameSession.playerCards as card (card.playerId)}
        <PlayerCard {card} />
    {/each}
</div>

<style>
    .players {
        display: flex;
        flex-direction: column;
        gap: 8px;
    }
</style>
