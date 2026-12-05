<script lang="ts">
    import { getGameSession } from '$lib/model/sessionContext.svelte.js'
    import RailroadCard from './RailroadCard.svelte'

    let { pane = false }: { pane?: boolean } = $props()

    const gameSession = getGameSession()
</script>

<!-- The six railroads in Railroad Order: the one operating or on the block has a dark edge, one
     the player may pick a gold edge. -->
<div class="railroads" class:pane>
    {#each gameSession.railroadCards as card (card.railroadId)}
        <RailroadCard
            {card}
            {pane}
            active={card.railroadId === gameSession.activeRailroadId}
            selectable={gameSession.selectableRailroadIds.includes(card.railroadId)}
        />
    {/each}
</div>

<style>
    .railroads {
        display: flex;
        flex-direction: column;
        gap: 7px;
    }

    .railroads.pane {
        gap: 8px;
    }
</style>
