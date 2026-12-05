<script lang="ts">
    import { getGameSession } from '$lib/model/sessionContext.svelte.js'
    import ActionButton from './ActionButton.svelte'

    const gameSession = getGameSession()
</script>

<!-- The rings are chosen on the map; Done ends the building. -->
{#if gameSession.linkTargets.length > 0}
    <span class="hint">Choose a ringed link</span>
{/if}
<ActionButton onclick={() => gameSession.finishTrack()} disabled={!gameSession.canAct}
    >Done</ActionButton
>
