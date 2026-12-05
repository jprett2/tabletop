<script lang="ts">
    import { getGameSession } from '$lib/model/sessionContext.svelte.js'
    import Band from './Band.svelte'

    const gameSession = getGameSession()
</script>

<Band prompt={gameSession.actingStep ?? ''} />
