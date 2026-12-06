<script lang="ts">
    import { getGameSession } from '$lib/model/sessionContext.svelte.js'
    import { lineText } from '$lib/utils/history.js'
    import { waitingLine } from '$lib/utils/wording.js'
    import Band from './Band.svelte'

    // For a player not acting: who is being waited on and their decision, then the last turn's
    // lines as the history tells them, built from each action's record. No targets.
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

    // The newest turn with something to tell: the acting seat's own so far, or the one before.
    const recent = $derived(
        gameSession.historyGroups.find((turn) => turn.lines.length > 1) ??
            gameSession.historyGroups.find((turn) => turn.lines.length > 0)
    )
</script>

<Band prompt={line} />
<ul class="recent" aria-label="Last turn" data-waiting>
    {#each recent?.lines ?? [] as each (each.key)}
        <li>{lineText(each)}</li>
    {/each}
</ul>

<style>
    .recent {
        display: flex;
        flex-wrap: wrap;
        align-content: center;
        gap: 2px 14px;
        min-height: 64px;
        max-height: 64px;
        margin: 0;
        padding: 6px 12px;
        overflow: hidden;
        list-style: none;
        color: var(--br-ink);
        font-size: 13px;
    }

    @media (width < 40rem) {
        .recent {
            min-height: 0;
            max-height: 4.5rem;
            padding: 6px 10px;
        }
    }
</style>
