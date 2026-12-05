<script lang="ts">
    import { getGameSession } from '$lib/model/sessionContext.svelte.js'
    import RailroadCard from './RailroadCard.svelte'

    let { pane = false, grid = false }: { pane?: boolean; grid?: boolean } = $props()

    const gameSession = getGameSession()
</script>

<!-- The six railroads in Railroad Order: the one operating or on the block has a dark edge, one
     the player may pick a gold edge, and a press on it offers that railroad's share. -->
<div class="railroads" class:pane class:grid>
    {#each gameSession.railroadCards as card (card.railroadId)}
        <RailroadCard
            {card}
            {pane}
            active={card.railroadId === gameSession.activeRailroadId}
            selectable={gameSession.selectableRailroadIds.includes(card.railroadId)}
            onpick={() => gameSession.offerBullShare(card.railroadId)}
        />
    {/each}
</div>

<style>
    .railroads {
        display: flex;
        flex-direction: column;
        gap: 7px;
    }

    .railroads.grid {
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(240px, 1fr));
    }

    .railroads.pane {
        gap: 8px;
    }
</style>
