<script lang="ts">
    import { getGameSession } from '$lib/model/sessionContext.svelte.js'

    const gameSession = getGameSession()
</script>

<!-- The player's own turn: the prompt band. -->
<div class="panel">
    {#if gameSession.building}
        <div class="band">Place track</div>
    {:else if gameSession.buying}
        <div class="band">Buy 1 or 2</div>
    {:else}
        <div class="band">Build, or Sell and buy</div>
    {/if}
</div>

<style>
    .panel {
        display: flex;
        flex-direction: column;
    }

    .band {
        min-height: 36px;
        padding: 7px 12px;
        background: var(--sn-band);
        color: var(--sn-on-band);
        font-size: 16px;
        font-weight: 700;
    }
</style>
