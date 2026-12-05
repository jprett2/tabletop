<script lang="ts">
    import { getGameSession } from '$lib/model/sessionContext.svelte.js'
    import { waitingLine } from '$lib/utils/wording.js'
    import Band from './Band.svelte'

    const gameSession = getGameSession()

    const line = $derived.by(() => {
        const acting = gameSession.actingPlayerId
        if (acting === undefined) {
            return ''
        }
        const name = gameSession.getPlayerName(acting)
        const step = gameSession.actingStep
        return step ? waitingLine(name, step) : name
    })
</script>

<Band prompt={line} />
